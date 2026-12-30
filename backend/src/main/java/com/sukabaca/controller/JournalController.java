package com.sukabaca.controller;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Journal;
import com.sukabaca.model.Ringkasan;
import com.sukabaca.model.SmartSearch;
import com.sukabaca.model.User;
import com.sukabaca.repository.UserRepository;
import com.sukabaca.security.TokenService;
import com.sukabaca.service.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/journals")
public class JournalController {

    private final JournalQueryService queryService;
    private final JournalCommandService commandService;
    private final JournalFileService fileService;
    private final AiSummarizationService aiSummarizationService;
    private final UserRepository userRepository;
    private final JournalMapper mapper;

    public JournalController(JournalQueryService queryService,
                             JournalCommandService commandService,
                             JournalFileService fileService,
                             AiSummarizationService aiSummarizationService,
                             UserRepository userRepository,
                             JournalMapper mapper) {
        this.queryService = queryService;
        this.commandService = commandService;
        this.fileService = fileService;
        this.aiSummarizationService = aiSummarizationService;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    @GetMapping
    public List<Map<String, Object>> getAllJournals(@RequestParam(required = false) String search,
                                                    @RequestParam(required = false) Long userId,
                                                    HttpServletRequest request) {
        return queryService.getAllJournals(search, userId, request);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getJournalById(@PathVariable Long id, HttpServletRequest request) {
        return queryService.getJournalById(id, request)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadJournalMultipart(@RequestParam("title") String title,
                                                    @RequestParam(value = "author", required = false) String author,
                                                    @RequestParam(value = "publishDate", required = false) String publishDate,
                                                    @RequestParam(value = "year", required = false) String year,
                                                    @RequestParam(value = "category", required = false) String category,
                                                    @RequestParam(value = "formatFile", required = false) String formatFile,
                                                    @RequestParam(value = "abstract", required = false) String abstractParam,
                                                    @RequestParam(value = "content", required = false) String contentParam,
                                                    @RequestParam(value = "file", required = false) MultipartFile file,
                                                    HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        String originalFileName = null;
        byte[] fileBytes = readMultipartBytes(file);
        if (fileBytes != null) {
            originalFileName = file.getOriginalFilename();
        }
        String effectiveYear = (publishDate != null && !publishDate.isBlank()) ? publishDate : year;
        var req = new JournalCommandService.UploadRequest(
                title, author, category, effectiveYear, formatFile, abstractParam, contentParam, originalFileName, fileBytes);
        return ResponseEntity.ok(commandService.uploadJournal(user, req));
    }

    @PostMapping(value = "/upload", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> uploadJournal(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        if (body == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Body permintaan wajib diisi");
        }
        String rawFileName = body.get("fileName") != null ? String.valueOf(body.get("fileName")) : null;
        byte[] fileBytes = decodeBase64File(body.get("fileBase64"));
        Object rawYear = body.get("publishDate") != null ? body.get("publishDate") : body.get("year");
        var req = new JournalCommandService.UploadRequest(
                body.get("title"), body.get("author"), body.get("category"), rawYear,
                body.get("formatFile"), body.get("abstract"), body.get("content"), rawFileName, fileBytes);
        return ResponseEntity.ok(commandService.uploadJournal(user, req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateJournal(@PathVariable Long id,
                                           @RequestBody Map<String, Object> body,
                                           HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(commandService.updateJournal(id, body, actor));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteJournal(@PathVariable Long id, HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        commandService.deleteJournal(id, actor);
        return ResponseEntity.ok(Map.of("status", "success", "message", "Jurnal berhasil dihapus"));
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<?> getJournalFile(@PathVariable Long id,
                                            @RequestParam(defaultValue = "false") boolean download) {
        return queryService.findJournal(id)
                .flatMap(journal -> fileService.loadJournalFile(journal, download))
                .map(loaded -> ResponseEntity.ok()
                        .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
                        .contentType(MediaType.parseMediaType(loaded.mediaType()))
                        .header("Content-Disposition", loaded.disposition().toString())
                        .header("X-Content-Type-Options", "nosniff")
                        .body(loaded.bytes()))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/docx-preview")
    public ResponseEntity<?> getDocxPreview(@PathVariable Long id) {
        Journal journal = queryService.requireJournal(id);
        return fileService.loadDocxPreview(journal)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/summarize/start")
    public ResponseEntity<?> startSummarize(@PathVariable Long id,
                                            @RequestBody(required = false) Map<String, String> body,
                                            HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        Journal journal = queryService.requireJournal(id);
        String requestedModel = body != null ? body.get("model") : AiSummarizationService.BASIC_LABEL;
        return ResponseEntity.accepted().body(mapper.serializeJob(aiSummarizationService.startJob(journal, user, requestedModel)));
    }

    @GetMapping("/summarize-jobs/{jobId}")
    public ResponseEntity<?> getSummarizeJob(@PathVariable String jobId, HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(mapper.serializeJob(aiSummarizationService.getJob(jobId, user.getId())));
    }

    @PostMapping("/{id}/summarize")
    public ResponseEntity<?> summarizeJournal(@PathVariable Long id,
                                              @RequestBody(required = false) Map<String, String> body,
                                              HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        Journal journal = queryService.requireJournal(id);
        String requestedModel = body != null ? body.get("model") : AiSummarizationService.BASIC_LABEL;
        Ringkasan ringkasan = aiSummarizationService.summarizeSynchronously(journal, user, requestedModel);
        return ResponseEntity.ok(Map.of(
                "status", "success",
                "ringkasanId", ringkasan.getRingkasanId(),
                "journalId", journal.getId(),
                "model", ringkasan.getModel(),
                "isi", ringkasan.getIsi(),
                "tanggalDibuat", ringkasan.getTanggalDibuat().toString()
        ));
    }

    @PostMapping("/{id}/view")
    public ResponseEntity<?> recordView(@PathVariable Long id, HttpServletRequest request) {
        long views = commandService.recordView(id, TokenService.optionalUser(request, userRepository));
        return ResponseEntity.ok(Map.of("status", "success", "journalId", id, "views", views));
    }

    @PostMapping("/{id}/download")
    public ResponseEntity<?> recordDownload(@PathVariable Long id, HttpServletRequest request) {
        long downloads = commandService.recordDownload(id, TokenService.optionalUser(request, userRepository));
        return ResponseEntity.ok(Map.of("status", "success", "journalId", id, "download", downloads));
    }

    @PostMapping("/smart-search")
    public ResponseEntity<?> smartSearchJournals(@RequestBody(required = false) SmartSearch searchCriteria,
                                                 HttpServletRequest request) {
        return ResponseEntity.ok(queryService.smartSearch(searchCriteria, request));
    }

    @GetMapping("/history")
    public ResponseEntity<?> getUserHistory(HttpServletRequest request) {
        return ResponseEntity.ok(queryService.getUserHistory(TokenService.requireUser(request, userRepository)));
    }

    @GetMapping("/saved")
    public ResponseEntity<?> getSavedJournals(HttpServletRequest request) {
        return ResponseEntity.ok(queryService.getSavedJournals(TokenService.requireUser(request, userRepository)));
    }

    @PostMapping("/{id}/save")
    public ResponseEntity<?> saveJournal(@PathVariable Long id, HttpServletRequest request) {
        commandService.saveJournal(id, TokenService.requireUser(request, userRepository));
        return ResponseEntity.ok(Map.of("status", "success", "saved", true, "journalId", id));
    }

    @DeleteMapping("/{id}/save")
    public ResponseEntity<?> unsaveJournal(@PathVariable Long id, HttpServletRequest request) {
        commandService.unsaveJournal(id, TokenService.requireUser(request, userRepository));
        return ResponseEntity.ok(Map.of("status", "success", "saved", false, "journalId", id));
    }

    @GetMapping("/{id}/ringkasan")
    public ResponseEntity<?> getRingkasanByJournalId(@PathVariable Long id) {
        return ResponseEntity.ok(queryService.getRingkasanByJournalId(id));
    }

    @GetMapping("/{id}/ringkasan/pdf")
    public ResponseEntity<byte[]> getRingkasanPdf(@PathVariable Long id,
                                                  @RequestParam(defaultValue = "false") boolean download) {
        JournalQueryService.GeneratedPdf pdf = queryService.generateRingkasanPdf(id);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
                .header("Content-Disposition", fileService.buildSummaryPdfDisposition(pdf.journalTitle(), download).toString())
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(pdf.bytes().length)
                .body(pdf.bytes());
    }

    private static byte[] readMultipartBytes(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return null;
        }
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Gagal membaca berkas unggahan");
        }
    }

    private static byte[] decodeBase64File(Object rawBase64) {
        if (rawBase64 == null || String.valueOf(rawBase64).isBlank()) {
            return null;
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(String.valueOf(rawBase64));
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Data berkas tidak valid");
        }
        if (decoded.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Berkas tidak boleh kosong");
        }
        return decoded;
    }
}
