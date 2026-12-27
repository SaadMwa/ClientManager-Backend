import type { Request, Response } from "express";
import Note from "../models/noteModel.js"
import Client from "../models/clientModel.js"
import Project from "../models/projectModel.js";
import TimeLog from "../models/timeLog.js";
import { normalizeWhatsAppNumber } from "../utils/whatsapp.js";
import { nextFollowUpFromDays, parseUntil } from "../utils/followUp.js";
import { parseOptionalDate } from "../utils/projectValidation.js";

// Create client
export const createClient = async (req: Request, res: Response) => {
  try {
    const { name, email, whatsappNumber } = req.body ?? {};
    
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Client name is required" });
    }

    if (!email || !String(email).trim()) {
      return res.status(400).json({ message: "Client email is required" });
    }

    if (!req.user?.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }    

    const parsedWhatsApp = normalizeWhatsAppNumber(whatsappNumber);
    if (!parsedWhatsApp.valid) {
      return res.status(400).json({ message: "Enter a valid Pakistani mobile or international WhatsApp number" });
    }

    const client = await Client.create({
      name,
      userId: req.user.id,
      email: email,
      ...(parsedWhatsApp.normalized ? { whatsappNumber: parsedWhatsApp.normalized } : {}),
    });

    res.status(201).json(client);
  } catch (error) {
    console.error("Create client error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Get All Clients for a user
export const getClients = async(req: any, res: any) => {
  try{
    const Page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 5));
    // Treat the search box text as plain text, not as a regular expression
    const search = String(req.query.search || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const query = {
      userId: req.user.id,
      name: { $regex: search, $options: "i" },
    };

     const total = await Client.countDocuments(query);

    const clients = await Client.find(query)
      .skip((Page - 1) * limit)
      .limit(limit)
      .sort({ createdAt: -1 });

    res.json({
      clients,
      total,
      page: Page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Get clients error:", error);
    res.status(500).json({ message: "Error fetching clients" });
  }
};


// Get single client
export const getClientById = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }
    
    const client = await Client.findById(req.params.id);
    
    // Check if client exists AND belongs to user
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    
    if (client.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to view this client" });
    }
    
    res.json(client);
  } catch (error) {
    console.error("Get client by id error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Update client
export const updateClient = async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    if (!req.user?.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }
     if (body.name === undefined || !String(body.name).trim()) {
      return res.status(400).json({ message: "Client name is required" });
    }

    if (body.email === undefined || !String(body.email).trim()) {
      return res.status(400).json({ message: "Client email is required" });
    }
    if (!req.params.id) {
      return res.status(400).json({ message: "Client ID is required" });
    }

    const hasWhatsAppNumber = Object.prototype.hasOwnProperty.call(body, "whatsappNumber");
    const parsedWhatsApp = hasWhatsAppNumber
      ? normalizeWhatsAppNumber(body.whatsappNumber)
      : { valid: true as const };
    if (!parsedWhatsApp.valid) {
      return res.status(400).json({ message: "Enter a valid Pakistani mobile or international WhatsApp number" });
    }

    const fieldsToSet: Record<string, unknown> = {
      name: body.name,
      email: body.email,
    };
    const fieldsToUnset: Record<string, ""> = {};
    if (hasWhatsAppNumber) {
      if (parsedWhatsApp.normalized) fieldsToSet.whatsappNumber = parsedWhatsApp.normalized;
      else fieldsToUnset.whatsappNumber = "";
    }
    
    const client = await Client.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      {
        $set: fieldsToSet,
        ...(Object.keys(fieldsToUnset).length ? { $unset: fieldsToUnset } : {}),
      },
      { new: true, runValidators: true }
    );
    
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    
    res.json(client);
  } catch (error) {
    console.error("Update client error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete client
export const deleteClient = async (req: Request, res: Response) => {
    try{
        if (!req.user?.id) {
          return res.status(401).json({ message: "User not authenticated" });
        }
        if (!req.params.id) {
          return res.status(400).json({ message: "Client ID is required" });
        }
        
        const client = await Client.findOneAndDelete({
          _id: req.params.id,
          userId: req.user.id
        });
        
        if (!client) {
          return res.status(404).json({ message: "Client not found" });
        }

        // Clean up everything that belonged to this client
        await Note.deleteMany({
          clientId: client._id,
          userId: req.user.id,
        });
        const projectIds = await Project.find({ clientId: client._id, userId: req.user.id }).distinct("_id");
        if (projectIds.length) {
          await TimeLog.deleteMany({
            userId: req.user.id,
            projectId: { $in: projectIds.map(String) },
          });
          await Project.deleteMany({ _id: { $in: projectIds }, userId: req.user.id });
        }
        
        res.json({ message: "Client deleted successfully" });
    } catch(error){
        console.error("Delete client error:", error);
        return res.status(500).json({ message: "Server Error" });
    }
}


// In clientController.js - UPDATE THIS FUNCTION
export const getDashboardStats = async(req: any, res: any) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }
    
    // Get total clients
    const totalClients = await Client.countDocuments({
      userId: req.user.id
    });

    // Get total notes only for active clients to avoid orphaned notes
    const clientIds = await Client.find({ userId: req.user.id }).distinct("_id");
    const totalNotes = await Note.countDocuments({
      userId: req.user.id,
      clientId: { $in: clientIds },
    });


    // Get recent clients (last 7 days)
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const recentClients = await Client.countDocuments({
      userId: req.user.id,
      createdAt: { $gte: oneWeekAgo },
    });
    
    res.json({
      totalClients,
      totalNotes,
      recentClients,
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    res.status(500).json({ 
      message: "Error fetching stats", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
};


// Clients whose follow-up is due (today or overdue). The browser sends ?until=<end of its local day>.
export const getFollowUps = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }
    const until = parseUntil(req.query.until);
    const clients = await Client.find({
      userId: req.user.id,
      nextFollowUpAt: { $ne: null, $lte: until },
    })
      .sort({ nextFollowUpAt: 1 })
      .limit(50);
    res.json(clients);
  } catch (error) {
    console.error("Get follow-ups error:", error);
    res.status(500).json({ message: "Error fetching follow-ups" });
  }
};

// Set or clear the next follow-up date for a client.
export const setFollowUp = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }
    const date = parseOptionalDate(req.body?.nextFollowUpAt);
    if (date === undefined || date === "invalid") {
      return res.status(400).json({ message: "Follow-up date must be a valid date, or null to clear it" });
    }
    const client = await Client.findOneAndUpdate(
      { _id: String(req.params.id), userId: req.user.id },
      { $set: { nextFollowUpAt: date } },
      { new: true }
    );
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    res.json(client);
  } catch (error) {
    console.error("Set follow-up error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// Record that the client was contacted now, and schedule the next follow-up (followUpInDays, 0 = none).
export const markContacted = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: "User not authenticated" });
    }
    const next = nextFollowUpFromDays(req.body?.followUpInDays);
    if (next === "invalid") {
      return res.status(400).json({ message: "followUpInDays must be a whole number from 0 to 365" });
    }
    const client = await Client.findOneAndUpdate(
      { _id: String(req.params.id), userId: req.user.id },
      { $set: { lastContactedAt: new Date(), nextFollowUpAt: next } },
      { new: true }
    );
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }
    res.json(client);
  } catch (error) {
    console.error("Mark contacted error:", error);
    res.status(500).json({ message: "Server error" });
  }
};
