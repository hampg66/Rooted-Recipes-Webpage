require('dotenv').config();

const express = require("express");
const { connectDB } = require("./config/database");

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
    res.send({ message: "Recipe API is running" });
});

async function startServer() {
    await connectDB();

    app.listen(3000, () => {
        console.log("Server is running on port 3000");
    });
}


startServer();