import type { Request, Response } from "express";
import mongoose from "mongoose";
import Project from "../models/projectModel.js";
import timeLog from "../models/timeLog.js";

export const CreateLogTime = async (req: Request, res: Response) => {

    if(!req.user){
        return res.status(401).json({message: "Unauthorized"});
    }

     try{
        const {projectId, hoursWorked, description, date} = req.body;

        if(!projectId || hoursWorked === undefined || hoursWorked === null || !date){
            return res.status(400).json({message: "Project ID, Hours Worked and Date are required"});
        }

        const hours = Number(hoursWorked);
        if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
            return res.status(400).json({ message: "Hours worked must be more than 0 and at most 24" });
        }
        if (Number.isNaN(new Date(date).getTime())) {
            return res.status(400).json({ message: "Date must be valid" });
        }

        // Only the owner of a project may log time against it
        const ownsProject = mongoose.Types.ObjectId.isValid(String(projectId))
            && await Project.exists({ _id: String(projectId), userId: req.user.id });
        if (!ownsProject) {
            return res.status(404).json({ message: "Project not found" });
        }

        const newTimeLog = await timeLog.create({
             userId: req.user?.id,
             projectId,
             hoursWorked: hours,
             description,
             date
        });     
        res.status(201).json(newTimeLog);
     } catch (error) {
        res.status(500).json({message: "Error logging time"});
     }
}


export const GetTimeLogsByProject = async (req: Request, res: Response) => {
    if (!req.user?.id) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    try {
        const projectId = String(req.params.projectId ?? "");
        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({ message: "Invalid project id" });
        }

        // Filtering by the signed-in user keeps other users' logs private
        const logs = await timeLog.find({ projectId, userId: req.user.id });
        return res.status(200).json(logs);
    } catch (error) {
        return res.status(500).json({ message: "Error fetching time logs" });
    }
};
