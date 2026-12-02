import { Router, type Request, type Response } from "express";
import { ReportFacade } from "../application/ReportFacade.js";
import { rateLimitDesdeEnv } from "../middleware/rateLimit.js";

const router: Router = Router();
const reportFacade = new ReportFacade();

router.use("/report", rateLimitDesdeEnv());

router.get("/report/:identificador", async (req: Request, res: Response) => {
  try {
    const informe = await reportFacade.generarInforme(String(req.params.identificador));
    res.json({ ok: true, data: informe });
  } catch (err) {
    console.error("[Report Error]:", err);
    const message = err instanceof Error ? err.message : String(err);
    const status = message.includes("Ingresá un DNI") ? 400 : 502;
    res.status(status).json({ ok: false, error: message });
  }
});

export default router;
