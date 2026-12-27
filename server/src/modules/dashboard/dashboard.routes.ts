import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { getDashboardOverview } from "./dashboard.service.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get("/overview", async (req, res, next) => {
  try {
    const overview = await getDashboardOverview(req.authUser!);
    res.json(overview);
  } catch (error) {
    next(error);
  }
});
