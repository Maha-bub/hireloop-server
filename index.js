import express from 'express';
import 'dotenv/config';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import Stripe from 'stripe';
const app = express()
const port = process.env.PORT || 5000;

app.use(express.json());
app.use(cors())

const client = new MongoClient(`mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.uhujvlp.mongodb.net/`);
const database = client.db("hireloopDB");
const users = database.collection("user")
const jobs = database.collection("jobs")
const applications = database.collection("applications")

const payment = database.collection('payment')

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
export async function connectToMongoDB() {
    try {
        await client.connect();
        console.log("You successfully connected to MongoDB!");
        return client;
    } catch (err) {
        console.dir(err);
    }
}

const connectedClient = connectToMongoDB()

app.get('/', (req, res) => {
    res.send('HireLoop Server is running fine')
});

//users related apis
app.get('/users', async (req, res) => {
    const cursor = users.find({});
    const result = await cursor.toArray();
    res.send(result);
})

app.get('/users/:id/premium', async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await users.findOne(query, { projection: { premium: 1 } });
    res.send(result);
})

app.post('/users', async (req, res) => {
    const user = req.body;
    const result = await users.insertOne(user);
    res.send(result);
})


//jobs related api
app.post('/jobs', async (req, res) => {


    const job = req.body
    const result = await jobs.insertOne(job)
    res.send(result);

})

app.get('/jobs', async (req, res) => {
    const query = {};

    console.log('query string', req.query);

    // Job Type Filter
    if (req.query.jobType) {
        query.jobType = req.query.jobType;
    }


    if (req.query.category) {
        query.category = req.query.category;
    }

    // Remote Filter
    if (req.query.isRemote !== undefined) {
        query.isRemote = req.query.isRemote === 'true';
    }

    // Search Filter
    if (req.query.search) {
        query.$or = [
            { title: { $regex: req.query.search, $options: 'i' } },
            { responsibilities: { $regex: req.query.search, $options: 'i' } },
            { requirements: { $regex: req.query.search, $options: 'i' } }
        ];
    }

    const cursor = jobs.find(query);
    const result = await cursor.toArray();

    res.send(result);
});
//delete a single jobs by id
app.delete('/jobs/:id', async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await jobs.deleteOne(query)
    res.send(result)
})

//api for applications saved to database
app.post('/applications', async (req, res) => {
    const application = req.body;
    const result = await applications.insertOne(application);
    res.send(result);
})


app.get('/applications', async (req, res) => {
    const query = {};
    if (req.query.applicantId) {
        query.userId = req.query.applicantId;
    }

    const cursor = applications.find(query);
    const result = await cursor.toArray();
    res.send(result);

})


app.get('/applications/count', async (req, res) => {
    const query = {};
    if (req.query.applicantId) {
        query.userId = req.query.applicantId;
    }

    const result = await applications.countDocuments(query)
    res.send({ count: result })
})

//payment related apis

app.post('/payments/checkout-verify', async (req, res) => {
    const { sessionId } = req.body;
    const {
        status,
        payment_status,
        customer_email,
        metadata,
        payment_intent
    } = await stripe.checkout.sessions.retrieve(sessionId)

    if (status === 'complete' && payment_status === 'paid') {
        const paymentExist = { sessionId };
        if (await payment.findOne(paymentExist)) {
            res.send({ success: false, message: 'Payment already exists' })
            return
        }
        const paymentRecord = {
            sessionId,
            status,
            payment_status,
            customer_email,
            userId: metadata.userId,
            payment_date: new Date(),
            payment_intent
        }
        const result = await payment.insertOne(paymentRecord)

        const query = { _id: new ObjectId(metadata.userId) }
        const updatedDoc = {
            $set: {
                premium: true
            }
        }
        const updatedResult = await users.updateOne({ _id: new ObjectId(metadata.userId) }, updatedDoc)
        res.send({ success: true, updatedResult })
        return
    }

    res.send({ success: false, message: 'Payment verification failed' })
})



app.listen(port, () => {
    console.log(`HireLoop Server is running at: ${port}`)
})