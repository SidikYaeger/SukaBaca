package com.sukabaca.service;

import org.apache.poi.xwpf.usermodel.*;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

final class DocxPreviewExtractor {

    private DocxPreviewExtractor() {}

    static List<Map<String, Object>> extractBlocks(byte[] bytes) {
        List<Map<String, Object>> blocks = new ArrayList<>();
        if (bytes == null || bytes.length == 0) {
            return blocks;
        }
        try (XWPFDocument doc = new XWPFDocument(new ByteArrayInputStream(bytes))) {
            for (IBodyElement element : doc.getBodyElements()) {
                Map<String, Object> block = extractElementBlock(element);
                if (block != null) {
                    blocks.add(block);
                }
            }
        } catch (Exception ignored) {
            return blocks;
        }
        return blocks;
    }

    private static Map<String, Object> extractElementBlock(IBodyElement element) {
        if (element instanceof XWPFParagraph para) {
            return extractParagraphBlock(para);
        }
        if (element instanceof XWPFTable table) {
            return extractTableBlock(table);
        }
        return null;
    }

    private static Map<String, Object> extractParagraphBlock(XWPFParagraph para) {
        String fullText = para.getText();
        if (fullText == null || fullText.isBlank()) {
            return null;
        }
        String style = para.getStyle() != null ? para.getStyle().toLowerCase(Locale.ROOT) : "";
        boolean isHeading1 = style.contains("heading1") || style.contains("title") || style.equals("1");
        boolean isHeading2 = !isHeading1 && (style.contains("heading") || style.contains("subtitle"));
        List<Map<String, Object>> runsOut = extractParagraphRuns(para, fullText);
        if (!isHeading1 && !isHeading2 && isShortAllBold(runsOut, fullText)) {
            isHeading2 = true;
        }
        Map<String, Object> block = new LinkedHashMap<>();
        block.put("type", isHeading1 ? "h1" : (isHeading2 ? "h2" : "p"));
        block.put("text", fullText.trim());
        block.put("runs", runsOut);
        return block;
    }

    private static List<Map<String, Object>> extractParagraphRuns(XWPFParagraph para, String fallbackText) {
        List<Map<String, Object>> runsOut = new ArrayList<>();
        List<XWPFRun> runs = para.getRuns();
        if (runs != null) {
            for (XWPFRun run : runs) {
                String rt = run.text();
                if (rt != null && !rt.isEmpty()) {
                    runsOut.add(runMap(rt, run.isBold(), run.isItalic()));
                }
            }
        }
        if (runsOut.isEmpty()) {
            runsOut.add(runMap(fallbackText, false, false));
        }
        return runsOut;
    }

    private static Map<String, Object> extractTableBlock(XWPFTable table) {
        List<List<String>> rowsOut = new ArrayList<>();
        for (XWPFTableRow row : table.getRows()) {
            List<String> cellsOut = extractTableCells(row);
            if (cellsOut != null) {
                rowsOut.add(cellsOut);
            }
        }
        if (rowsOut.isEmpty()) {
            return null;
        }
        Map<String, Object> tableBlock = new LinkedHashMap<>();
        tableBlock.put("type", "table");
        tableBlock.put("rows", rowsOut);
        return tableBlock;
    }

    private static List<String> extractTableCells(XWPFTableRow row) {
        List<String> cells = new ArrayList<>();
        boolean nonEmpty = false;
        for (XWPFTableCell cell : row.getTableCells()) {
            String txt = cell.getText() != null ? cell.getText().trim() : "";
            cells.add(txt);
            if (!txt.isEmpty()) {
                nonEmpty = true;
            }
        }
        return nonEmpty ? cells : null;
    }

    private static boolean isShortAllBold(List<Map<String, Object>> runsOut, String fullText) {
        return fullText.trim().length() <= 110
                && runsOut.stream().allMatch(r -> Boolean.TRUE.equals(r.get("bold")));
    }

    private static Map<String, Object> runMap(String text, boolean bold, boolean italic) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("text", text);
        map.put("bold", bold);
        map.put("italic", italic);
        return map;
    }
}
