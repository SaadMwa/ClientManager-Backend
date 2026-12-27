import type {Request, Response} from 'express';
import {GenerateInsights} from '../services/insightService.js';
import { parseTodayString } from '../utils/payment.js';

const getinsights = async (req: Request, res: Response) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({ message: "Not authenticated" });
        }
        const insights = await GenerateInsights(req.user.id, parseTodayString(req.query.today));
        res.json(insights);
    } catch (error) {
        console.error("Error generating insights:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export { getinsights };