import axios from "axios";
import WebSocket from "ws";
import fs from "fs";
import { stream as config } from "./config.js";

const filepathDate = new Date().toISOString().split("T")[0].replace(/-/g, "");
const folderPath = "./data";
const fileInterval = 1000 * 60 * 5; // 5 minutes
let fileStream, socket, lastMsg, filepath;


async function connectwss(token, cookie) {
    const hub = encodeURIComponent(JSON.stringify([{ name: "Streaming" }]));
    const encodedToken = encodeURIComponent(token);
    const url = `wss://livetiming.formula1.com/signalr/connect?clientProtocol=1.5&transport=webSockets&connectionToken=${encodedToken}&connectionData=${hub}`;

    const p = new Promise((res) => {
        const sock = new WebSocket(url, {
            headers: {
                "User-Agent": "BestHTTP",
                "Accept-Encoding": "gzip,identity",
                Cookie: cookie,
            },
        });

        sock.on("open", () => {
            console.log("streaming...");

            // Return socket
            res(sock);

            // Supervise for no messages
            config.timeout &&
                superviseStream(() => {
                    closeStream();
                });
        });

        sock.on("message", (data) => {
            const obj = JSON.parse(data);

            // Confirm there is data from stream otherwise message is empty and stream is over
            if (Object.keys(obj).length > 0) {
                lastMsg = Date.now();
                fileStream.write(data + ", ");
            }
        });
    });
    return p;
}

async function negotiate() {
    const hub = encodeURIComponent(JSON.stringify([{ name: "Streaming" }]));
    const url = `https://livetiming.formula1.com/signalr/negotiate?connectionData=${hub}&clientProtocol=1.5`;
    const resp = await axios.get(url);
    return resp;
}

async function createWebSocketConnection() {
    try {
        const resp = await negotiate();
        socket = await connectwss(resp.data["ConnectionToken"], resp.headers["set-cookie"]);

        socket.send(
            JSON.stringify({
                H: "Streaming", // The hub to invoke the method on
                M: "Subscribe", // The method to invoke
                A: [config.topics], // The arguments to pass to the method
                I: 1, // Client side id for the request/response
            })
        );
    } catch (e) {
        // Close stream on error
        await closeStream();
        console.error(e);
    }
}

async function superviseStream(cb) {
    // Initalized time
    lastMsg = Date.now();
    const {timeout} = config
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

async function createFilepath() {
    // Make data folder if it doesnt exist
    if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath);
    }

    if (process.argv[2]) {
        // Use file name argument provided by user
        if (process.argv[2].match(/(.json|.txt)$/)) {
            filepath += `${folderPath}/${process.argv[2]}`;
        } else {
            console.error("File needs to be .json or .txt");
            process.exit(128); // or whatever code pertains
        }
    } else {
        // Create filepath based on exisiting date and files
        let version = "v01"; // naming conversion is minimum 2 numbers

        const fileNames = fs.readdirSync("./data");
        fileNames.map((file) => {
            // Check if file has the same date
            if (file.includes(filepathDate)) {
                // Todo: Handle errors

                // Get old version number
                const oldVersion = file.split("-")[2].slice(1).replace(/(.json|.txt)$/, '');
                // increase by one
                const newVersion = parseInt(oldVersion) + 1;
                const extraZero = newVersion.toString().length === 1 ? "0" : '';
                version = `v${extraZero}${newVersion}`;
            }
        });

        // Set filepath name
        filepath = `${folderPath}/stream-${filepathDate}-${version}.json`;
    }
}

async function main() {


        console.log("new file and stream...");

        if (fileStream) {
            await closeStream();
        }

        // Create folder and filepath name
        createFilepath();

        // Create file stream
        fileStream = fs.createWriteStream(filepath, { flag: "wx" });
        // Start json with [
            fileStream.write("[");

            createWebSocketConnection();
}

async function closeStream() {
    // since every data point ends in a ,
    // End json with {} and }]
    fileStream.write("{}]");

    // Close streams [fileStream, webSocket]
    fileStream && await fileStream.close();
    socket && await socket.close();

    // Notify user
    console.log("stream closed");

    // Check file to see if data === [{}]
    // if so then delete file
    const data = fs.readFileSync(filepath, "utf8");
    if (data === "[{}]") {
        fs.unlink(filepath, (err) => {
            if (err) {
                console.error("No data, error while deleting file:", err);
                return;
            }
            console.log("No data - file deleted");
        });
    }
}

// Kill processes gracefully by closing the stream
async function killGracefully() {
    await closeStream();
    process.exit(128); // or whatever code pertains
}

// Process Event Handlers
process.once("SIGTERM", killGracefully);
process.once("SIGINT", killGracefully);



main();

setInterval(main, fileInterval);