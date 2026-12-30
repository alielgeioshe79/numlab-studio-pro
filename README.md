# 🧮 NumLab Studio Pro

![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-38BDF8?style=for-the-badge&logo=react&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-0EA5E9?style=for-the-badge&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Engine-SymPy%20%7C%20NumPy-3776AB?style=for-the-badge&logo=python&logoColor=white)
![ReportLab](https://img.shields.io/badge/Reports-ReportLab%20PDF-FF5722?style=for-the-badge)

**NumLab Studio Pro** is a full-stack interactive web platform designed for **Numerical Analysis**. It transforms classical root-finding, linear system solvers, and curve fitting algorithms into live visual races, step-by-step geometric plots, and exportable university-ready PDF lab reports.
## 🌐 Live Demo
- **Frontend (Live App):** [https://numlab-studio-pro.vercel.app](https://numlab-studio-pro.vercel.app)
- **Backend (API Docs):** [https://numlab-studio-pro-production.up.railway.app/docs](https://numlab-studio-pro-production.up.railway.app/docs)
---

## ✨ Core Features

### 1. 🤖 Smart Equation Assistant (`/api/ai-parse`)
- Parses natural language math prompts into structured solver inputs.
- Automatically extracts the equation `f(x)`, interval bounds `[a, b]`, and initial guesses (`x0`, `x1`).
- Supports polynomials, trigonometric (`sin`, `cos`), and exponential (`exp`) expressions, plus `= 0` equations.

### 2. 🏁 Live Algorithm Race (`/api/race`)
- Runs **Bisection**, **Newton-Raphson**, and **Secant** methods head-to-head on the same equation.
- Tracks iteration counts, approximate roots, relative errors, and declares the fastest converging winner.
- Includes interactive **Play / Pause / Step / Reset** playback controls.

### 3. 📐 Interactive Geometry Visualizer
- Frame-by-frame SVG plotting showing exact mathematical behavior:
  - **Bisection:** Dynamic interval bracketing `[a, b]` shrinking toward the root.
  - **Newton-Raphson:** Live tangent lines stepping along the curve.
  - **Secant:** Chord lines connecting consecutive approximations.

### 4. 📊 Linear Systems Arena (`/api/linear-system`)
- Side-by-side comparison of **Jacobi** and **Gauss-Seidel** iterative solvers.
- Displays per-iteration vectors, residuals, and convergence speed.

### 5. 📈 Curve Fitting Lab (`/api/curve-fit`)
- Computes **Linear Regression** models with exact `R²` goodness-of-fit scores.
- Generates symbolic **Lagrange Interpolation** polynomials for arbitrary data points.

### 6. 📄 Automated PDF Lab Report (`/api/export-pdf`)
- One-click generation of structured, print-ready PDF lab reports using **ReportLab**.
- Includes problem parameters, summary comparison tables, winning method metrics, and detailed iteration logs.

---

## 🏗️ Project Architecture

```text
numlab-studio-pro/
├── backend/
│   ├── main.py              # FastAPI server, numerical engines, AI parser & PDF generator
│   └── requirements.txt     # Python dependencies (FastAPI, SymPy, NumPy, ReportLab, Uvicorn)
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main React dashboard, race arena & SVG visualizer
│   │   ├── index.css        # Tailwind CSS styling
│   │   └── main.jsx         # React entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## 🔌 API Reference

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/api/ai-parse` | `POST` | Extracts `f(x)`, `[a, b]`, `x0`, and `x1` from natural language text. |
| `/api/race` | `POST` | Executes Bisection, Newton-Raphson, and Secant and returns full iteration history. |
| `/api/linear-system` | `POST` | Solves linear systems `Ax = b` using Jacobi and Gauss-Seidel. |
| `/api/curve-fit` | `POST` | Performs Linear Regression and symbolic Lagrange Interpolation. |
| `/api/export-pdf` | `POST` | Builds and streams a formatted PDF lab report. |

---

## 🛠️ Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Framer Motion, Lucide Icons
- **Backend:** FastAPI, Uvicorn, SymPy, NumPy, ReportLab
- **Deployment:** Vercel (Frontend) + Render (Backend)

---

## 🚀 Run Locally

### 1. Clone the repository
```bash
git clone [https://github.com/alielgeioshe79/numlab-studio-pro.git](https://github.com/alielgeioshe79/numlab-studio-pro.git)
cd numlab-studio-pro
```

### 2. Start the Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload
```
Backend will be live at **`http://127.0.0.1:8000`** (interactive Swagger docs at `/docs`).

### 3. Start the Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Frontend will be live at **`http://localhost:5173`**.

---

## 🌐 Deployment

- **Backend (Render):**
  - Root Directory: `backend`
  - Build Command: `pip install -r requirements.txt`
  - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Frontend (Vercel):**
  - Root Directory: `frontend`
  - Update the `API` base URL in `frontend/src/App.jsx` to your live Render URL + `/api`.

---

## 👨‍💻 Author

**Ali Mohamed Elgeioshe**  
Data Science & AI Student | Software Engineer & AI Automation Specialist  
- GitHub: [@alielgeioshe79](https://github.com/alielgeioshe79)
