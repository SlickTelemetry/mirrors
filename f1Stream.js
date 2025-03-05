const axios = require("axios");
const WebSocket = require("ws");
const { stream } = require("./config.js");

const BASE_URL = 'wss://livetiming.formula1.com/signalr/connect?clientProtocol=1.5&transport=webSockets&connectionToken=';
const CONNECTION_HUB = encodeURIComponent(JSON.stringify([{ name: "Streaming" }]));


// Streams
let socket = null;



// Last message time
// Use to check if stream is still active
let lastMsg = Date.now();


// TODO: Migrate to folder for session file
// Use constants.ts to configure folder paths

async function connectwss(token, cookie) {
    const encodedToken = encodeURIComponent(token);
    const url = `${BASE_URL}${encodedToken}&connectionData=${CONNECTION_HUB}`;

    const webSocketPromise = new Promise((res, rej) => {
        const sock = new WebSocket(url, {
            headers: {
                "User-Agent": "BestHTTP",
                "Accept-Encoding": "gzip,identity",
                Cookie: cookie,
            },
        });

        sock.on("error", (err) => {
            console.error("error", err);
            rej(err);
        });

        sock.on("open", () => {
            console.log("streaming...");

            // Return socket
            res(sock);

            // Supervise for no messages
            // stream.timeout &&
            //     superviseStream(() => {
            //         closeStream();
            //     });
        });

        // sock.on("message", (data) => {
        //     const obj = JSON.parse(data.toString());

        //     // Confirm there is data from stream otherwise message is empty and stream is over
        //     if (Object.keys(obj).length > 0) {
        //         lastMsg = Date.now();
        //         fileStream.write(data + ", ");
        //     }
        // });

    });
    return webSocketPromise;
}

async function negotiate() {
    const hub = encodeURIComponent(JSON.stringify([{ name: "Streaming" }]));
    const url = `https://livetiming.formula1.com/signalr/negotiate?connectionData=${hub}&clientProtocol=1.5`;
    const resp = await axios.get(url);
    console.log("negotiating response...");

    // Get the request origin
    // const requestOrigin = resp.config;
    // console.log("Request origin:", requestOrigin);


    return resp;
}

async function createWebSocketConnection() {
    try {
        const resp = await negotiate();
        socket = await connectwss(resp.data["ConnectionToken"], resp.headers["set-cookie"]);

        socket.send && socket.send(
            JSON.stringify({
                H: "Streaming", // The hub to invoke the method on
                M: "Subscribe", // The method to invoke
                A: [stream.topics], // The arguments to pass to the method
                I: 1, // Client side id for the request/response
            })
        );

        return socket;
    } catch (e) {
        // Close stream on error
        await closeStream();
        console.error(e);
    }
}
module.exports = { createWebSocketConnection };

async function superviseStream(cb){
    // Initalized time
    lastMsg = Date.now();
    const { timeout } = stream;
    // 1 second loop
    // This checks to that we are still receiving messages
    while (true) {
        if (timeout !== 0 && Date.now() - lastMsg > timeout) {
            console.warn(`timeout - no data for ${timeout / 1000}s`);
            cb();
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
}


async function closeStream() {
    // since every data point ends in a ,
    // End json with {} and }]
    // fileStream.write("{}]");

    // Close streams [fileStream, webSocket]
    // fileStream && fileStream.close();
    socket && socket.close();

    // Notify user
    console.log("stream closed");

    // Check file to see if data === [{}]
    // if so then delete file
    // const data = fs.readFileSync(`${folderPath}/${fileName}`, "utf8");
    // console.log("file data:", data);
    // if (data === "[{}]") {
        // fs.unlink(fileName, (err) => {
            // if (err) {
                // console.error("No data, error while deleting file:", err);
                // return;
            // }
            // console.log("No data - file deleted");
        // });
    // }

    // If data parse file
    // await parseInputFile(fileName);
    // console.log("file sent to parser", fileName);

    return
}

// Kill processes gracefully by closing the stream
async function killGracefully() {
    console.log("kill gracefully");
    await closeStream();
    process.exit(128); // or whatever code pertains
}

// Process Event Handlers
process.once("SIGTERM", killGracefully);
process.once("SIGINT", killGracefully);
