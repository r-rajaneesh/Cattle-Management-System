import express from "express";
import { Cattle } from "../models/Cattle";
import { History } from "../models/History";

const router = express.Router();

// Get all cattle
router.get("/", async (req, res) => {
  try {
    const cattle = await Cattle.find().sort({ updatedAt: -1 });
    res.json(cattle);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch cattle" });
  }
});

// Get aggregate stats for dashboard
router.get("/stats", async (req, res) => {
  try {
    const totalCattle = await Cattle.countDocuments();
    const activeHealthIssues = await Cattle.countDocuments({ status: { $ne: "Healthy" } });
    
    // Aggregate health status breakdown
    const healthBreakdown = await Cattle.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);

    // Aggregate milk production trends (Last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const productionTrends = await Cattle.aggregate([
      { $unwind: "$milkProduction" },
      { $match: { "milkProduction.date": { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$milkProduction.date" } },
          totalYield: { $sum: "$milkProduction.amount" },
          count: { $sum: 1 }
        }
      },
      { $sort: { "_id": 1 } }
    ]);

    // Aggregate financial trends (Summary)
    const financeSummary = await Cattle.aggregate([
      { $unwind: "$finance" },
      {
        $group: {
          _id: "$finance.type",
          total: { $sum: "$finance.amount" }
        }
      }
    ]);

    const income = financeSummary.find(f => f._id === "income")?.total || 0;
    const expense = financeSummary.find(f => f._id === "expense")?.total || 0;

    // Daily averages for dashboard
    const weightStats = await Cattle.aggregate([
      { $group: { _id: null, avgWeight: { $avg: "$weight" } } }
    ]);

    res.json({
      totalCattle,
      activeHealthIssues,
      avgWeight: Math.round(weightStats[0]?.avgWeight || 0),
      dailyMilk: productionTrends.length > 0 ? Math.round(productionTrends[productionTrends.length - 1].totalYield) : 0,
      healthBreakdown: healthBreakdown.map(h => ({ status: h._id, count: h.count })),
      productionTrends: productionTrends.map(p => ({ date: p._id, yield: p.totalYield })),
      finances: { income, expense, net: income - expense }
    });
  } catch (error) {
    console.error("Stats Error:", error);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// Get single cattle with history
router.get("/:id", async (req, res) => {
  try {
    const cattle = await Cattle.findById(req.params.id);
    const history = await History.find({ cattleId: req.params.id }).sort({ timestamp: -1 });
    res.json({ cattle, history });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch cattle details" });
  }
});

// Get global history feed
router.get("/history/recent", async (req, res) => {
  try {
    const history = await History.find().sort({ timestamp: -1 }).limit(10);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch global history" });
  }
});

// Create or Update Cattle (with Auto-History)
router.post("/", async (req, res) => {
  try {
    const { uid, ...data } = req.body;
    
    // Defensive numeric parsing to prevent 500 crashes on empty strings
    if (data.age !== undefined) data.age = Number(data.age) || 0;
    if (data.weight !== undefined) data.weight = Number(data.weight) || 0;
    
    // Ensure nested arrays are actually arrays
    if (data.milkProduction && !Array.isArray(data.milkProduction)) {
      data.milkProduction = [data.milkProduction];
    }

    let cattle = await Cattle.findOne({ uid });

    if (cattle) {
      // Update existing
      Object.assign(cattle, data);
      await cattle.save();
      await History.create({ cattleId: cattle._id, data: cattle.toObject(), changeType: "update" });
    } else {
      // Create new
      cattle = await Cattle.create({ uid, ...data });
      await History.create({ cattleId: cattle._id, data: cattle.toObject(), changeType: "create" });
    }

    res.json(cattle);
  } catch (error: any) {
    console.error("[CATTLE_SAVE_ERROR]", error.message, error.stack);
    res.status(500).json({ error: error.message });
  }
});

// Sync from NFC card (Overwrites DB basic fields, saves history)
router.post("/:id/sync-from-card", async (req, res) => {
  try {
    const cattle = await Cattle.findById(req.params.id);
    if (!cattle) return res.status(404).json({ error: "Cattle not found" });

    // Save old state in history
    await History.create({
      cattleId: cattle._id,
      data: cattle.toObject(),
      changeType: "sync",
      changedBy: "NFC Reader Conflict Resolution"
    });

    // Update basic fields from the card
    const data = req.body;
    if (data.name) cattle.name = data.name;
    if (data.internalId) cattle.internalId = data.internalId;
    if (data.breed) cattle.breed = data.breed;
    if (data.age) cattle.age = Number(data.age);
    if (data.weight) cattle.weight = Number(data.weight);
    if (data.status) cattle.status = data.status;

    await cattle.save();
    
    // We already have a history record indicating the old state, so we don't strictly need a 'post-sync' history record,
    // though the standard pattern above makes one on 'update'. We'll stick to one record before changes.

    res.json(cattle);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Restore from history
router.post("/restore/:historyId", async (req, res) => {
  try {
    const history = await History.findById(req.params.historyId);
    if (!history) return res.status(404).json({ error: "History record not found" });

    const cattle = await Cattle.findById(history.cattleId);
    if (!cattle) return res.status(404).json({ error: "Original cattle record not found" });

    Object.assign(cattle, history.data);
    await cattle.save();
    
    await History.create({ 
      cattleId: cattle._id, 
      data: cattle.toObject(), 
      changeType: "sync",
      changedBy: "System (Restore)" 
    });

    res.json(cattle);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete cattle
router.delete("/:id", async (req, res) => {
  try {
    const cattle = await Cattle.findByIdAndDelete(req.params.id);
    if (!cattle) return res.status(404).json({ error: "Cattle not found" });
    
    // Optional: Keep history but mark as orphaned/deleted
    await History.updateMany({ cattleId: req.params.id }, { $set: { isOrphaned: true } });
    
    res.json({ success: true, message: "Cattle deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
