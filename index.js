const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const app = express();
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

dotenv.config();
const stripe = require("stripe")(process.env.STRIPE_KEY);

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
    const userCollection = db.collection("users");
    const paymentCollection = db.collection("payments");
    const roleCollection = db.collection("roleRequests");

    // get all donations and also using limit
    app.get("/donations", async (req, res) => {
      try {
        const limit = parseInt(req.query.limit); // e.g., /donations?limit=8
        let cursor = donationCollection.find();

        if (limit) {
          cursor = cursor.limit(limit);
        }

        const donations = await cursor.toArray();
        res.send(donations);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch donations" });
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

        res.send(donation);
      } catch (error) {
        console.error("Error fetching donation by ID:", error);
        res.status(500).json({ message: "Server error" });
      }
    });
    // POST: add a new donation
    app.post("/donations", async (req, res) => {
      const donation = req.body;

      const result = await donationCollection.insertOne(donation);
      res.status(201).send({
        message: "Donation added successfully",
        insertedId: result.insertedId,
      });
    });

    // GET /donations/restaurant?email=b@gmail.com
    app.get("/myDonations", async (req, res) => {
      const userEmail = req.query.email;
      if (!userEmail)
        return res.status(400).send({ message: "Email required" });

      const donations = await donationCollection
        .find({ email: userEmail })
        .sort({ created_at: -1 })
        .toArray();

      res.send(donations);
    });
    // ✅ POST API to add user with role
    app.post("/users", async (req, res) => {
      const user = req.body; // expects: { name, email, role }

      if (!user?.email || !user?.role) {
        return res
          .status(400)
          .json({ message: "Email and role are required." });
      }

      const existing = await userCollection.findOne({ email: user.email });
      if (existing) {
        return res.status(409).json({ message: "User already exists." });
      }

      const result = await userCollection.insertOne(user);
      res.status(201).json(result);
    });
    // get api user Profile
    app.get("/users", async (req, res) => {
      try {
        const email = req.query.email;

        if (!email) {
          return res.status(400).send({ message: "Email query is required" });
        }

        const user = await userCollection.findOne({ email });

        res.send(user);
      } catch (error) {
        console.error("Failed to get user:", error);
        res.status(500).send({ message: "Internal server error" });
      }
    });
    // GET /users/role/:email
    app.get("/users/role/:email", async (req, res) => {
      try {
        const email = req.params.email;

        const user = await userCollection.findOne({ email });

        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }

        res.send({ role: user.role });
      } catch (error) {
        console.error("Error checking user role:", error);
        res.status(500).send({ message: "Server error" });
      }
    });
    // create payment intent for stripe
    app.post("/create-payment-intent", async (req, res) => {
      const amountInCents = req.body.amount;
      // Create a PaymentIntent with the order amount and currency
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: "usd",
        automatic_payment_methods: {
          enabled: true,
        },
      });

      res.send({
        clientSecret: paymentIntent.client_secret,
      });
    });
    // post payment info to db

    app.post("/payments", async (req, res) => {
      try {
        const payment = req.body;

        const result = await paymentCollection.insertOne(payment);
        res.send({
          success: true,
          message: "Payment recorded successfully",
          insertedId: result.insertedId,
        });
      } catch (error) {
        console.error("Error saving payment:", error);
        res
          .status(500)
          .send({ success: false, message: "Internal server error" });
      }
    });

    //  POST API to handle role requests
    app.post("/roleRequests", async (req, res) => {
      try {
        const requestInfo = req.body;
        const email = requestInfo?.email;

        const result = await db
          .collection("roleRequests")
          .insertOne(requestInfo);

        res.send({
          success: true,
          message: "Role request submitted successfully",
          insertedId: result.insertedId,
        });
      } catch (error) {
        console.error("Role request error:", error);
        res
          .status(500)
          .send({ success: false, message: "Internal server error" });
      }
    });
    //  /roleRequests/check?email=user@example.com
    app.get("/roleRequests/check", async (req, res) => {
      const email = req.query.email;
      const existing = await db.collection("roleRequests").findOne({
        email,
        status: { $in: ["Pending", "Approved"] },
      });

      if (existing) {
        return res.status(200).send({ exists: true, status: existing.status });
      }

      res.send({ exists: false });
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
