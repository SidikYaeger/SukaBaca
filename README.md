# SukaBaca – Academic Repository & Research Discovery Platform

## 📖 Overview
SukaBaca is a modern, AI‑enhanced platform for storing, discovering, and summarizing scholarly articles. It provides a unified workspace where students, lecturers, and researchers can:
- Upload and manage journal PDFs.
- Search across multiple criteria (keyword, topic, author, year, etc.).
- Generate concise AI‑driven summaries of full‑text papers.
- Discuss and review publications with peers.

The UI follows a **Sharp‑Edged Architectural Design System** (0 px border‑radius, strong 1 px outlines) and implements core UX laws (Fitts, Hick, Jakob, etc.) for a clean, efficient experience.

---

## ✨ Key Features
| Feature | Description |
|---|---|
| **Smart Search & Filter** | Multi‑criteria search with granular filters, ranking by relevance, views, and download count. |
| **AI Literature Summarizer** | Automatic extraction of methodology, key findings, and conclusions using NVIDIA/Spring AI models. |
| **Exportable Summaries** | Download AI‑generated executive PDFs ready for citation. |
| **Peer Reviews & Discussions** | Star ratings, comment threads, and collaborative validation of research. |
| **Drag‑and‑Drop Workspace** | Upload PDFs or DOCX files; text is extracted automatically for indexing. |
| **Tiered Quotas** | Free and Pro plans with daily AI‑summarization limits. |


---

## 🏗️ Architecture & Technology Stack
```
SukaBaca-main/
├─ backend/                 # Spring Boot 3.3.4 (Java 21) REST API
│  ├─ src/main/java/com/sukabaca/   # Controllers, Services, Entities
│  └─ pom.xml                     # Maven dependencies & plugins
├─ frontend/                # React 18 + Vite 6 SPA
│  ├─ src/
│  │  ├─ components/        # UI primitives, Header, Drawer, Book visualisation
│  │  ├─ pages/             # Home, Search, ArticleDetail, Reader, Workspace, Auth
│  │  └─ services/          # API clients (Auth, Journal, Review)
│  ├─ tailwind.config.js   # 0 px radius, academic colour palette
│  └─ vite.config.js       # Development server with proxy to backend
└─ docs/                    # Design report, UI guidelines
```
- **Frontend**: React 18, Tailwind CSS 3, Motion (Framer‑Motion successor) for animations.
- **Backend**: Spring Boot 3, Java 21, Spring Data JPA, MySQL 8, JWT authentication.
- **AI**: NVIDIA / Spring AI integration for summarization.
- **Database**: MySQL (or MariaDB) with JPA‑managed entities.

---

## 🛠️ Installation & Local Development
### Prerequisites
1. **Node.js** ≥ 18 (recommended 20 LTS) with `npm`.
2. **Java Development Kit** 21 (e.g., AdoptOpenJDK Temurin).
3. **Apache Maven** ≥ 3.8.
4. **MySQL** server (default port 3306).

### Step‑by‑Step
1. **Clone the repository**
   ```bash
   git clone https://github.com/your‑org/sukabaca-main.git
   cd sukabaca-main
   ```
2. **Configure the database**
   ```sql
   CREATE DATABASE IF NOT EXISTS sukabaca_db;
   ```
   Update `backend/src/main/resources/application.properties` with your MySQL credentials.
3. **Run the backend**
   ```powershell
   cd backend
   mvn clean spring-boot:run
   ```
   The API will be available at `http://localhost:8080`.
4. **Run the frontend**
   ```powershell
   cd ../frontend
   npm install
   npm run dev
   ```
   Open your browser at **[http://localhost:5173](http://localhost:5173)**.
5. **Optional – Enable AI services**
   Set the environment variables required by Spring AI (e.g., `SPRING_AI_OPENAI_API_KEY`).

---

## 🚀 Running the Project
- **Development**: Use the steps above. Hot‑module reloading is enabled via Vite.
- **Production build**:
  ```bash
  cd frontend
  npm run build   # Generates static assets in dist/
  ```
  Serve the `dist/` folder with any static web server (NGINX, Netlify, etc.) and proxy API calls to the Spring Boot service.

---

## 🤝 Contribution Guidelines
1. **Fork** the repository and create a feature branch.
2. Follow the existing code style (Prettier for JS/TS, Checkstyle for Java).
3. Write unit tests for new logic (React Testing Library, JUnit).
4. Open a Pull Request with a clear description and reference to an issue.
5. Ensure the CI pipeline passes before merging.

---

## 📦 Changelog
### 2026‑11‑29
- Implemented collision‑based opacity fading for floating 3D books on the Home page.
- Fixed syntax errors in `FloatingBooks3D.jsx` and `ScatteredBooksStack3D.jsx`.
- Updated README with detailed project overview and installation steps.

---

## 📄 License & Team
SukaBaca is released under the **MIT License**.

**Developed by** the IMK (Interaction Design) class project team, 2026‑2027.

---

*For any questions or issues, please open an issue on GitHub or contact the maintainers.*