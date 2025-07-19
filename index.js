const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const app = express();
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

dotenv.config();

// Middleware
app.use(cors());
app.use(express.json());
console.log(process.env.DB_PASS);

// MongoDB Setup
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.2eivw68.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
async function run() {
  try {
    await client.connect();
    const db = client.db("giveDish");
    const donationCollection = db.collection("donations");

    // get all donations and also using limit
    app.get("/donations", async (req, res) => {
      try {
        const limit = parseInt(req.query.limit); // e.g., /donations?limit=8
        let cursor = donationCollection.find();

        if (limit) {
          cursor = cursor.limit(limit);
        }

        const donations = await cursor.toArray();
        res.json(donations);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch donations" });
      }
    });
    // Get single donation by ID
    app.get("/donations/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const donation = await donationCollection.findOne({
          _id: new ObjectId(id),
        });

        if (!donation) {
          return res.status(404).json({ message: "Donation not found" });
        }

        res.json(donation);
      } catch (error) {
        console.error("Error fetching donation by ID:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } catch (err) {
    // console.error("❌ MongoDB connection failed:", err);
  }
}
run().catch(console.dir);

// sample  api
app.get("/", (req, res) => {
  res.send("🍽️ Food Donation API is running!");
});
// start the server
app.listen(port, () => {
  console.log(`🚀 Server running on http://localhost:${port}`);
});
