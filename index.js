import express from 'express';
import 'dotenv/config';
import cors from 'cors';
import { MongoClient } from 'mongodb';

const app = express()
const port = process.env.PORT || 5000;

app.use(express.json());
app.use(cors())

const client = new MongoClient(`mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.uhujvlp.mongodb.net/`);
const database = client.db("hireloopDB");
const users = database.collection("user")
const jobs = database.collection("jobs")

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
app.get('/users', async (req, res) => {
    const cursor = users.find({});
    const result = await cursor.toArray();
    res.send(result);
})


//jobs related api
app.post('/jobs', async (req, res) => {
    const job = req.body
    const result = await jobs.insertOne(job)
    res.send(result);

})



app.get('/jobs', async (req, res) => {
    const cursor = jobs.find({})
    const result = await cursor.toArray()
    res.send(result);
})

app.listen(port, () => {
    console.log(`HireLoop Server is running at: ${port}`)
})