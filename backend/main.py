from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import sympy as sp
import numpy as np
import io
import re
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

app = FastAPI(title="NumLab Studio Pro API", version="2.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

X = sp.Symbol("x")

def parse_func(eq: str):
    clean_eq = eq.replace("^", "**").strip()
    expr = sp.sympify(clean_eq)
    f = sp.lambdify(X, expr, "math")
    df_expr = sp.diff(expr, X)
    df = sp.lambdify(X, df_expr, "math")
    return expr, df_expr, f, df

class RaceRequest(BaseModel):
    equation: str
    a: float = 1.0
    b: float = 2.0
    x0: float = 1.5
    x1: float = 2.0
    tol: float = 1e-5
    max_iter: int = 50

class LinearSystemRequest(BaseModel):
    A: List[List[float]]
    b: List[float]
    iterations: int = 10

class PointsRequest(BaseModel):
    xs: List[float]
    ys: List[float]
    target_x: Optional[float] = None

class AIParseRequest(BaseModel):
    prompt: str

class PDFReportRequest(BaseModel):
    equation: str
    derivative: str
    winner: Optional[str] = None
    results: Dict[str, Any]

def safe_eval(fn, val):
    try:
        res = float(fn(val))
        if np.isnan(res) or np.isinf(res):
            return None
        return res
    except Exception:
        return None

def run_bisection(f, a, b, tol, max_iter):
    steps = []
    fa, fb = safe_eval(f, a), safe_eval(f, b)
    if fa is None or fb is None or fa * fb >= 0:
        return {"error": "f(a) and f(b) must have opposite signs.", "steps": [], "converged": False}
    xr_old = a
    for i in range(1, max_iter + 1):
        xr = (a + b) / 2.0
        fxr = safe_eval(f, xr)
        if fxr is None:
            return {"error": "Math error during evaluation.", "steps": steps, "converged": False}
        err = abs((xr - xr_old) / xr) * 100 if (i > 1 and xr != 0) else 100.0
        steps.append({"iter": i, "x": round(xr, 8), "fx": round(fxr, 8), "error": round(err, 6), "a": round(a, 6), "b": round(b, 6)})
        if abs(fxr) < tol or (i > 1 and err < tol):
            return {"root": round(xr, 8), "iterations": i, "final_error": round(err, 6), "steps": steps, "converged": True}
        if fa * fxr < 0:
            b, fb = xr, fxr
        else:
            a, fa = xr, fxr
        xr_old = xr
    return {"root": round(xr, 8), "iterations": max_iter, "final_error": round(err, 6), "steps": steps, "converged": False}

def run_newton(f, df, x0, tol, max_iter):
    steps = []
    x = x0
    for i in range(1, max_iter + 1):
        fx = safe_eval(f, x)
        d = safe_eval(df, x)
        if fx is None or d is None or abs(d) < 1e-15:
            return {"error": "Derivative is zero or undefined.", "steps": steps, "converged": False}
        x_new = x - fx / d
        err = abs((x_new - x) / x_new) * 100 if x_new != 0 else 100.0
        fx_new = safe_eval(f, x_new)
        steps.append({"iter": i, "x": round(x_new, 8), "prev_x": round(x, 8), "prev_fx": round(fx, 8), "slope": round(d, 6), "fx": round(fx_new if fx_new is not None else 0, 8), "error": round(err, 6)})
        if fx_new is not None and (abs(fx_new) < tol or err < tol):
            return {"root": round(x_new, 8), "iterations": i, "final_error": round(err, 6), "steps": steps, "converged": True}
        x = x_new
    return {"root": round(x, 8), "iterations": max_iter, "final_error": round(err, 6), "steps": steps, "converged": False}

def run_secant(f, x0, x1, tol, max_iter):
    steps = []
    for i in range(1, max_iter + 1):
        f0, f1 = safe_eval(f, x0), safe_eval(f, x1)
        if f0 is None or f1 is None or abs(f1 - f0) < 1e-15:
            return {"error": "Division by zero (f(x1) == f(x0)).", "steps": steps, "converged": False}
        x2 = x1 - f1 * (x1 - x0) / (f1 - f0)
        err = abs((x2 - x1) / x2) * 100 if x2 != 0 else 100.0
        fx2 = safe_eval(f, x2)
        steps.append({"iter": i, "x": round(x2, 8), "x0": round(x0, 6), "f0": round(f0, 6), "x1": round(x1, 6), "f1": round(f1, 6), "fx": round(fx2 if fx2 is not None else 0, 8), "error": round(err, 6)})
        if fx2 is not None and (abs(fx2) < tol or err < tol):
            return {"root": round(x2, 8), "iterations": i, "final_error": round(err, 6), "steps": steps, "converged": True}
        x0, x1 = x1, x2
    return {"root": round(x1, 8), "iterations": max_iter, "final_error": round(err, 6), "steps": steps, "converged": False}

@app.post("/api/ai-parse")
def ai_parse_problem(req: AIParseRequest):
    """Smart natural-language equation & parameter extractor (works offline with regex/SymPy)."""
    text = req.prompt.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Please enter a problem description.")

    # Normalize Arabic/common math phrasing
    t = text.replace("×", "*").replace("÷", "/").replace("−", "-")
    t = re.sub(r"(\d)(x)", r"*", t, flags=re.IGNORECASE)

    # 1. Try to extract equation like "f(x) = x^3 - x - 2" or "x^3 - 4*x - 9 = 0"
    eq = "x^3 - x - 2"
    m_fx = re.search(r"f\s*\(\s*x\s*\)\s*=\s*([^,;\n]+)", t, flags=re.IGNORECASE)
    m_eq0 = re.search(r"([xX0-9\+\-\*/\^\(\)\.\s]+)=\s*0", t)
    if m_fx:
        eq = m_fx.group(1).strip()
    elif m_eq0:
        eq = m_eq0.group(1).strip()
    elif "x" in t.lower():
        # fallback: pick chunk containing x
        parts = re.split(r"[,;\n]|between|on|with|from|start", t, flags=re.IGNORECASE)
        for p in parts:
            if "x" in p.lower():
                eq = p.replace("f(x)", "").replace("=", "").strip()
                break

    # 2. Extract interval [a, b] or "between a and b"
    a, b = 1.0, 2.0
    m_bracket = re.search(r"\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]", t)
    m_between = re.search(r"(?:between|from|on)\s+(-?\d+(?:\.\d+)?)\s+(?:and|to)\s+(-?\d+(?:\.\d+)?)", t, flags=re.IGNORECASE)
    if m_bracket:
        a, b = float(m_bracket.group(1)), float(m_bracket.group(2))
    elif m_between:
        a, b = float(m_between.group(1)), float(m_between.group(2))

    # 3. Extract x0 and x1 if present
    m_x0 = re.search(r"x0\s*=\s*(-?\d+(?:\.\d+)?)", t, flags=re.IGNORECASE)
    m_x1 = re.search(r"x1\s*=\s*(-?\d+(?:\.\d+)?)", t, flags=re.IGNORECASE)
    x0 = float(m_x0.group(1)) if m_x0 else round((a + b) / 2.0, 4)
    x1 = float(m_x1.group(1)) if m_x1 else b

    # Clean up trailing words from equation
    eq = re.split(r"\s+(?:between|from|on|with|for|in)\b", eq, flags=re.IGNORECASE)[0].strip()

    try:
        sp.sympify(eq.replace("^", "**"))
    except Exception:
        raise HTTPException(status_code=400, detail=f"Could not parse equation: '{eq}'. Try format like: f(x) = x^3 - 4*x - 9 on [2, 3]")

    return {
        "equation": eq,
        "a": a,
        "b": b,
        "x0": x0,
        "x1": x1,
        "message": f"Extracted f(x) = {eq} on [{a}, {b}] with x0={x0}, x1={x1}"
    }

@app.post("/api/export-pdf")
def export_pdf_report(req: PDFReportRequest):
    """Generates a clean, university-ready PDF lab report from the race results."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    elements = []

    title_style = ParagraphStyle("TitleStyle", parent=styles["Heading1"], textColor=colors.HexColor("#0284C7"), fontSize=18, spaceAfter=6)
    sub_style = ParagraphStyle("SubStyle", parent=styles["Normal"], textColor=colors.HexColor("#475569"), fontSize=10, spaceAfter=14)

    elements.append(Paragraph("NumLab Studio Pro — Numerical Analysis Lab Report", title_style))
    elements.append(Paragraph(f"Equation: <b>f(x) = {req.equation}</b> &nbsp;|&nbsp; Derivative: <b>f'(x) = {req.derivative}</b>", sub_style))

    if req.winner:
        elements.append(Paragraph(f"<b>Fastest Algorithm:</b> {req.winner}", styles["Normal"]))
        elements.append(Spacer(1, 12))

    # Summary Table
    summary_data = [["Algorithm", "Root", "Iterations", "Final Error (%)", "Status"]]
    for name, info in req.results.items():
        if info.get("error"):
            summary_data.append([name, "N/A", "N/A", "N/A", f"Error: {info['error']}"])
        else:
            status = "Winner (Fastest)" if req.winner == name else ("Converged" if info.get("converged") else "Max Iter")
            summary_data.append([
                name,
                str(info.get("root", "")),
                str(info.get("iterations", "")),
                str(info.get("final_error", "")),
                status
            ])

    t = Table(summary_data, colWidths=[120, 100, 75, 95, 130])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#38BDF8")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 18))

    # Detailed steps for each converged algorithm
    for name, info in req.results.items():
        steps = info.get("steps", [])
        if not steps:
            continue
        elements.append(Paragraph(f"<b>{name} — Iteration Details</b>", styles["Heading3"]))
        step_rows = [["Iter", "x", "f(x)", "Error (%)"]]
        for s in steps[:25]:  # cap to keep PDF concise
            step_rows.append([str(s["iter"]), str(s["x"]), str(s["fx"]), str(s["error"])])
        st = Table(step_rows, colWidths=[60, 150, 150, 120])
        st.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ]))
        elements.append(st)
        elements.append(Spacer(1, 12))

    doc.build(elements)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=NumLab_Lab_Report.pdf"}
    )

@app.post("/api/race")
def algorithm_race(req: RaceRequest):
    try:
        expr, df_expr, f, df = parse_func(req.equation)
        results = {
            "Bisection": run_bisection(f, req.a, req.b, req.tol, req.max_iter),
            "Newton-Raphson": run_newton(f, df, req.x0, req.tol, req.max_iter),
            "Secant": run_secant(f, req.x0, req.x1, req.tol, req.max_iter),
        }
        winner = min(
            [k for k, v in results.items() if v.get("converged")],
            key=lambda k: results[k]["iterations"],
            default=None
        )
        lo = min(req.a, req.b, req.x0, req.x1) - 1.0
        hi = max(req.a, req.b, req.x0, req.x1) + 1.0
        if winner and results[winner].get("root") is not None:
            r = results[winner]["root"]
            lo = min(lo, r - 1.2)
            hi = max(hi, r + 1.2)
        xs_plot = np.linspace(lo, hi, 180)
        curve = []
        for xv in xs_plot:
            yv = safe_eval(f, xv)
            if yv is not None and abs(yv) < 1e4:
                curve.append({"x": round(float(xv), 5), "y": round(float(yv), 5)})

        return {
            "equation": str(expr),
            "derivative": str(df_expr),
            "winner": winner,
            "results": results,
            "curve": curve,
            "domain": [round(lo, 3), round(hi, 3)]
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/linear-system")
def solve_linear(req: LinearSystemRequest):
    try:
        A, b = req.A, req.b
        n = len(A)
        if n == 0 or len(b) != n or any(len(row) != n for row in A):
            raise ValueError("Matrix A must be square (n x n) and match vector b length.")
        xj, xs = [0.0] * n, [0.0] * n
        history = []
        for k in range(1, req.iterations + 1):
            xj_new = [(b[i] - sum(A[i][j] * xj[j] for j in range(n) if j != i)) / A[i][i] for i in range(n)]
            for i in range(n):
                xs[i] = (b[i] - sum(A[i][j] * xs[j] for j in range(n) if j != i)) / A[i][i]
            err_j = max(abs(xj_new[i] - xj[i]) for i in range(n))
            err_s = max(abs(b[i] - sum(A[i][j] * xs[j] for j in range(n))) for i in range(n))
            res_j = max(abs(b[i] - sum(A[i][j] * xj_new[j] for j in range(n))) for i in range(n))
            xj = xj_new
            history.append({
                "iter": k,
                "jacobi": [round(v, 5) for v in xj],
                "seidel": [round(v, 5) for v in xs],
                "jacobi_err": round(err_j, 6),
                "jacobi_res": round(res_j, 6),
                "seidel_err": round(err_s, 6),
            })
        return {"history": history, "final_jacobi": history[-1]["jacobi"], "final_seidel": history[-1]["seidel"]}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/curve-fit")
def curve_fit(req: PointsRequest):
    try:
        xs, ys = np.array(req.xs, dtype=float), np.array(req.ys, dtype=float)
        if len(xs) < 2 or len(xs) != len(ys):
            raise ValueError("Need at least 2 matching (X, Y) points.")
        slope, intercept = np.polyfit(xs, ys, 1)
        preds = slope * xs + intercept
        ss_res = np.sum((ys - preds) ** 2)
        ss_tot = np.sum((ys - np.mean(ys)) ** 2)
        r2 = 1.0 if ss_tot == 0 else float(1 - ss_res / ss_tot)
        reg_target = float(slope * req.target_x + intercept) if req.target_x is not None else None

        poly = 0
        for i in range(len(xs)):
            term = 1
            for j in range(len(xs)):
                if i != j:
                    term *= (X - xs[j]) / (xs[i] - xs[j])
            poly += ys[i] * term
        poly = sp.expand(poly)
        lag_fn = sp.lambdify(X, poly, "math")
        lag_target = float(poly.subs(X, req.target_x)) if req.target_x is not None else None

        x_min, x_max = float(np.min(xs)) - 1.0, float(np.max(xs)) + 1.0
        if req.target_x is not None:
            x_min = min(x_min, req.target_x - 0.5)
            x_max = max(x_max, req.target_x + 0.5)
        grid = np.linspace(x_min, x_max, 120)
        reg_line = [{"x": round(float(xv), 4), "y": round(float(slope * xv + intercept), 4)} for xv in grid]
        lag_curve = []
        for xv in grid:
            yv = safe_eval(lag_fn, xv)
            if yv is not None and abs(yv) < 1e4:
                lag_curve.append({"x": round(float(xv), 4), "y": round(float(yv), 4)})

        return {
            "regression": {
                "slope": round(float(slope), 5),
                "intercept": round(float(intercept), 5),
                "r2": round(r2, 5),
                "target_y": round(reg_target, 5) if reg_target is not None else None,
                "line": reg_line
            },
            "lagrange": {
                "polynomial": str(poly),
                "target_y": round(lag_target, 5) if lag_target is not None else None,
                "curve": lag_curve
            },
            "points": [{"x": round(float(x), 4), "y": round(float(y), 4)} for x, y in zip(xs, ys)]
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
