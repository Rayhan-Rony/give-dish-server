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
    // await client.connect();
    const db = client.db("giveDish");
    const donationCollection = db.collection("donations");
    const userCollection = db.collection("users");
    const paymentCollection = db.collection("payments");
    const roleCollection = db.collection("roleRequests");
    const favoritesCollection = db.collection("favorites");
    const reviewsCollection = db.collection("reviews");
    const requestCollection = db.collection("requests");
    const featuredCollection = db.collection("featured");

    // get all donations
    app.get("/donations", async (req, res) => {
      try {
        let cursor = donationCollection.find();

        const donations = await cursor.sort({ created_at: -1 }).toArray();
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
    // update the donations
    app.patch("/donations/:id", async (req, res) => {
      const { id } = req.params;
      const updatedDonation = req.body;
      console.log(updatedDonation);

      try {
        const result = await donationCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updatedDonation }
        );

        res.send(result);
      } catch (error) {
        console.error("Error updating donation:", error);
        res.status(500).send({ error: "Failed to update donation" });
      }
    });
    // delete donations
    app.delete("/donations/:id", async (req, res) => {
      const donationId = req.params.id;

      try {
        const result = await donationCollection.deleteOne({
          _id: new ObjectId(donationId),
        });

        res.send(result); // result.deletedCount will be 1 if deletion was successful
      } catch (error) {
        console.error("Delete donation error:", error);
        res.status(500).send({ error: "Failed to delete donation" });
      }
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
          const users = await userCollection.find().toArray();
          return res.send(users);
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

    // post a user favoritesCollection
    app.post("/favorites", async (req, res) => {
      const { userEmail, donationId } = req.body;

      // Prevent duplicate
      const exists = await favoritesCollection.findOne({
        userEmail,
        donationId,
      });
      if (exists) {
        return res.status(409).send({ message: "Already in favorites" });
      }

      const result = await favoritesCollection.insertOne({
        userEmail,
        donationId,
      });

      res.send(result);
    });

    // get the user specific favorites
    app.get("/favorites", async (req, res) => {
      const email = req.query.email;

      // Runs a MongoDB aggregation pipeline on the favoritesCollection and converts the result to an array.
      const favorites = await favoritesCollection
        .aggregate([
          // This $match filters documents in the favorites collection by user:
          { $match: { userEmail: email } },
          {
            // Convert donationId from string to ObjectId
            $addFields: {
              donationObjId: { $toObjectId: "$donationId" },
            },
          },
          {
            $lookup: {
              from: "donations", // Join with "donations" collection
              localField: "donationObjId", // Field in favorites collection
              foreignField: "_id", // Match it with _id in donations
              as: "donation", // Output joined result as "donation" array
            },
          },
          // Before unwind
          // { donation: [ { title: "Pizza", ... } ] }

          // After unwind
          // { donation: { title: "Pizza", ... } }

          { $unwind: "$donation" },

          {
            $project: {
              _id: 0, // Exclude the internal MongoDB _id field
              donation: 1, // Include full donation object
              savedAt: 1, // Include the saved timestamp
            },
          },
        ])
        .toArray();

      res.send(favorites);
    });
    // delete from favorites
    app.delete("/favorites/:id", async (req, res) => {
      const { email } = req.query;
      const id = req.params.id;
      // console.log(email, id);

      const result = await favoritesCollection.deleteOne({
        userEmail: email,
        donationId: id,
      });

      res.send(result);
    });

    // post review api
    app.post("/reviews", async (req, res) => {
      const review = req.body;

      try {
        // Convert donationId to ObjectId for consistency
        review.donationId = new ObjectId(review.donationId);

        const result = await reviewsCollection.insertOne(review);
        res.send(result);
      } catch (error) {
        console.error("Error posting review:", error);
        res.status(500).send({ message: "Internal Server Error" });
      }
    });
    // GET all reviews for a specific donation
    app.get("/reviews", async (req, res) => {
      const donationId = req.query.donationId;

      try {
        const reviews = await reviewsCollection
          .find({ donationId: new ObjectId(donationId) })
          .sort({ date: -1 }) // newest first
          .toArray();
        res.send(reviews);
      } catch (error) {
        console.error("Error loading reviews:", error);
        res.status(500).send({ message: "Failed to fetch reviews" });
      }
    });

    // get user specific reviews
    app.get("/reviews/user", async (req, res) => {
      const email = req.query.email;

      try {
        const reviewsWithDonationInfo = await reviewsCollection
          .aggregate([
            { $match: { email } }, // Filter reviews by user email
            {
              $lookup: {
                from: "donations", // donations collection to join
                localField: "donationId", // field in reviews
                foreignField: "_id", // field in donations
                as: "donationDetails", // output array field
              },
            },
            { $unwind: "$donationDetails" }, // flatten the donationDetails array
            {
              $project: {
                _id: 1,
                description: 1,
                rating: 1,
                review_at: 1,
                donationId: 1,
                // Include the desired donation fields
                donationTitle: "$donationDetails.title",
                restaurantName: "$donationDetails.restaurant",
              },
            },
          ])
          .toArray();

        res.send(reviewsWithDonationInfo);
      } catch (error) {
        console.error("Error fetching reviews with donation info:", error);
        res.status(500).send({ error: "Internal server error" });
      }
    });
    // DELETE /reviews/:id
    app.delete("/reviews/:id", async (req, res) => {
      const { id } = req.params;
      const result = await reviewsCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send(result);
    });

    // transactions history
    app.get("/transactions", async (req, res) => {
      try {
        const email = req.query.email;

        const result = await paymentCollection
          .aggregate([
            {
              $match: { email },
            },
            {
              $lookup: {
                from: "roleRequests", // the other collection
                localField: "email", // field in transactions
                foreignField: "email", // field in roleRequests
                as: "roleInfo", // array of matched documents
              },
            },
            {
              $unwind: {
                path: "$roleInfo",
                preserveNullAndEmptyArrays: true, // in case no roleRequest found
              },
            },
            {
              $project: {
                _id: 1,
                email: 1,
                transactionId: 1,
                amount: 1,
                paid_At: 1,
                status: "$roleInfo.status", // project status from joined roleRequest
              },
            },
            {
              $sort: { date: -1 },
            },
          ])
          .toArray();

        res.send(result);
      } catch (error) {
        console.error("Aggregation error:", error);
        res.status(500).send({ error: "Internal Server Error" });
      }
    });
    // POST /requests
    app.post("/requests", async (req, res) => {
      const request = req.body;
      const result = await requestCollection.insertOne(request);
      res.send(result);
    });
    app.get("/donation-requests/single", async (req, res) => {
      const { donationId, email } = req.query;
      const request = await requestCollection.findOne({
        donationId,
        charityEmail: email,
      });
      res.send(request);
    });
    // PATCH /donation-requests/:id
    app.patch("/donation-requests/:id", async (req, res) => {
      const { id } = req.params;
      const updateData = req.body;

      try {
        // Step 1: Update requestCollection
        const requestUpdate = await requestCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updateData }
        );

        // Step 2: Get the updated request to find the donationId
        const requestDoc = await requestCollection.findOne({
          _id: new ObjectId(id),
        });

        // Step 3: Update donationCollection using donationId from requestDoc
        const donationUpdate = await donationCollection.updateOne(
          { _id: new ObjectId(requestDoc.donationId) },
          { $set: { status: updateData.status } }
        );

        res.send({
          message: "Both collections updated successfully",
          requestUpdate,
          donationUpdate,
        });
      } catch (error) {
        console.error("Error updating collections:", error);
        res.status(500).send({ error: "Failed to update records" });
      }
    });

    // my request
    app.get("/donation-requests/user/:email", async (req, res) => {
      const { email } = req.params;
      const result = await requestCollection
        .find({
          charityEmail: email,
        })
        .toArray();
      res.send(result);
    });
    // delete Request
    app.delete("/donation-requests/:id", async (req, res) => {
      const { id } = req.params;
      const result = await requestCollection.deleteOne({
        _id: new ObjectId(id),
        status: "Pending", // Prevent deletion of Accepted/Rejected
      });
      res.send(result);
    });
    // for my pickups
    app.get("/donation-requests/charity/:email", async (req, res) => {
      const { email } = req.params;
      const result = await requestCollection
        .find({ charityEmail: email })
        .toArray();
      res.send(result);
    });
    // restaurant specific donations request
    app.get("/donation-requests/restaurant", async (req, res) => {
      const queryEmail = req.query.email;
      const query = { restaurantEmail: queryEmail };

      const result = await requestCollection.find(query).toArray();
      res.send(result);
    });

    // update the request status
    app.patch("/donation-requests/status/:id", async (req, res) => {
      const { id } = req.params;
      const { status, donationId } = req.body;

      const result = await requestCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: { status } }
      );

      // If accepted, reject others for same donationId
      if (status === "Accepted") {
        await requestCollection.updateMany(
          {
            donationId,
            _id: { $ne: new ObjectId(id) },
            status: "Pending",
          },
          { $set: { status: "Rejected" } }
        );
      }

      res.send(result);
    });
    // Only show picked up donations for the logged-in charity
    app.get("/donation-requests/picked-up", async (req, res) => {
      const email = req.query.email; // or from token: req.decoded.email
      const query = {
        charityEmail: email,
        status: "Picked Up",
      };

      const result = await requestCollection.find(query).toArray();
      res.send(result);
    });

    // PATCH /users/:id
    app.patch("/users/:id", async (req, res) => {
      const id = req.params.id;
      const { role } = req.body;
      const result = await userCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: { role } }
      );
      res.send(result);
    });
    // DELETE /users/:id
    app.delete("/users/:id", async (req, res) => {
      const id = req.params.id;
      const result = await userCollection.deleteOne({ _id: new ObjectId(id) });
      res.send(result);
    });
    // GET /role-requests
    app.get("/role-requests", async (req, res) => {
      const requests = await roleCollection.find().toArray();
      res.send(requests);
    });
    // PATCH /users with query email
    app.patch("/users", async (req, res) => {
      const { role } = req.body;
      const result = await userCollection.updateOne(
        { email: req.query.email },
        { $set: { role } }
      );
      res.send(result);
    });

    // PATCH /role-requests/:id
    app.patch("/role-requests/:id", async (req, res) => {
      const { status } = req.body;
      const result = await roleCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status } }
      );
      res.send(result);
    });
    // GET /donation-requests
    app.get("/donation-requests", async (req, res) => {
      const result = await requestCollection.find().toArray();
      res.send(result);
    });
    // DELETE /donation-requests with query
    app.delete("/donation-requests", async (req, res) => {
      const id = req.query.id;
      const result = await requestCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send(result);
    });
    // GET /donations/verified
    app.get("/donations/verified/status", async (req, res) => {
      const verifiedDonations = await donationCollection
        .find({ vStatus: "Verified" })
        .toArray();
      res.send(verifiedDonations);
    });
    // POST /featured-donations
    app.post("/featured-donations", async (req, res) => {
      const donation = req.body;
      const alreadyFeatured = await featuredCollection.findOne({
        _id: donation._id,
      });

      if (alreadyFeatured) {
        return res.status(400).send({ message: "Already featured" });
      }

      const result = await featuredCollection.insertOne(donation);
      res.send(result);
    });
    // ✅ GET latest 3 charity requests
    app.get("/charity-requests/latest", async (req, res) => {
      try {
        const latestRequests = await requestCollection
          .find()
          .sort({
            requestedAt: -1,
          })
          .limit(3)
          .toArray();
        res.send(latestRequests);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch charity requests" });
      }
    });
    // GET /donations/verified
    app.get("/donations/verified/post", async (req, res) => {
      const donations = await donationCollection
        .find({ vStatus: "Verified" })
        .toArray();
      res.send(donations);
    });
    // GET /donations/featured?limit=8
    app.get("/donations/featured/home", async (req, res) => {
      const limit = parseInt(req.query.limit) || 8;
      try {
        const donations = await featuredCollection
          .find()
          .sort({ created_at: -1 }) // Sort by latest first
          .limit(limit)
          .toArray();

        res.send(donations);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch featured donations" });
      }
    });

    app.patch("/donations/status/update/:id", async (req, res) => {
      const { status } = req.body;
      const updateResult = await donationCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status } }
      );
      const result = await featuredCollection.updateOne(
        { _id: req.params.id },
        { $set: { status } }
      );
      res.send(result);
    });

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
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
