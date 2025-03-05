const express = require('express');
const cors = require('cors');
const app = express();

const { createWebSocketConnection } = require('./f1Stream.js');
const { parseData } = require('./streamParse.js');



app.use(cors());

app.get("/stream", (req, res) => {
    // Set the response headers to support SSE
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    createWebSocketConnection().then((socket) => {
        // Send a message every second
        socket.on("message", (data) => {
            const realData = parseData(data.toString());
            // console.log('Data', data);
            //
            res.write(`data: ${data.toString()}\n\n`); // Send data to the frontend using SSE format
        });
    });
});

app.listen(3000, () => {
    console.log('Server is running on port 3000');
});