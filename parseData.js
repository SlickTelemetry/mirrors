import sampleData from "./data/sampleData.js";
import { parse as config } from "./config.js";
import fs from "fs";
import zlib from 'zlib'
import { stringify } from "querystring";

const track_status_mapping = {
    AllClear: "1",
    Yellow: "2",
    SCDeployed: "4",
    Red: "5",
    VSCDeployed: "6",
    VSCEnding: "7",
};


function decodeAndParse(text, type) {
    // Step 1: Base64 decode
    let buffer = Buffer.from(text, 'base64');

    // Step 2: Decompress using raw DEFLATE (equivalent to -zlib.MAX_WBITS in Python)
    let decompressed = zlib.inflateRawSync(buffer);

    // Step 3: Convert to UTF-8 while handling UTF-8 BOM
    let decodedText = decompressed.toString('utf-8').replace(/^\uFEFF/, '');

    // Step 4: Parse (assuming it's JSON, adjust as needed)
    const dataObj = JSON.parse(decodedText);

    // return decodedText

    if (type === "position") {
        return dataObj.Position.map((positionArray) => {
            return Object.keys(positionArray["Entries"]).map((drv) => ({
                [drv]: {
                x: positionArray["Entries"][drv]["X"],
                y: positionArray["Entries"][drv]["Y"],
                z: positionArray["Entries"][drv]["Z"],
                status: positionArray["Entries"][drv]["Status"],
                },
            }));
        });
    }

    if (type === "car") {
        return dataObj.Entries.map((entry) => {
            return Object.keys(entry.Cars).map((drv) => ({
                [drv]: {
                rpm: entry["Cars"][drv]["Channels"]["0"],
                speed: entry["Cars"][drv]["Channels"]["2"],
                ngear: entry["Cars"][drv]["Channels"]["3"],
                throttle: entry["Cars"][drv]["Channels"]["4"],
                brake: entry["Cars"][drv]["Channels"]["5"],
                drs: entry["Cars"][drv]["Channels"]["45"],
                },
            }));
        });
    }
}

const formatLiveStreamData = (fileData) => {
    // TODO:  handle duplicates
    const removeDuplicates = true;
    if (!fileData) {
        console.error('File is empty')
        return;
    }

    fileData.map((data) => {

        // ? R value might be results
        if (data.R) {
            // console.log("Results? -", JSON.stringify(data.R));
        }

        // Data message from singalR client and content isn't empty
        if (data.M && data.M.length > 0) {
            data.M.map((m) => {

                // confirma message data/attributes
                if (m.A) {

                    // todo: modify dt to time-difference from start of session
                    // *** this is deconstructed in order to find time differnce
                    let [cat, msg, dt] = m.A;


                    if (cat === 'CarData.z') {
                        msg =  decodeAndParse(msg, 'car')
                    }

                    if (cat === 'Position.z') {
                        msg = decodeAndParse(msg, 'position')
                    }

                    // Parse Message
                    translateMsg([cat, msg, dt]);
                }
            });
        }
    });

    // Todo: write to a json file
    fs.writeFileSync('./data/parserTest.json', JSON.stringify(config.data))
    // console.log("data", JSON.stringify(config.data));
};

const translateMsg = (data) => {

    const [cat, msg, td] = data;

    // Session Data is added to track or session status
    if (cat === "SessionData") {
        parseSession(msg);
    }

    // If data is not from TrackStatur or SessionStatus hub
    if (!["TrackStatus", "SessionStatus"].includes(cat)) {
        // add to category or create category
        if (Object.keys(config.data).includes(cat)) {
            config.data[cat] = [...config.data[cat], [td, msg]];
        } else {
            config.data[cat] = [[td, msg]];
        }
    }
};

const parseSession = (msg) => {
    //  make sure the categories exist as we want to append to them
    if (!config.data["TrackStatus"]) {
        config.data["TrackStatus"] = { Time: [], Status: [], Message: [] };
    }
    if (!config.data["SessionStatus"]) {
        config.data["TrackStatus"] = { Time: [], Status: [] };
    }

    // Format accordingly
    // Thank you FastF1
    if (msg["StatusSeries"] && typeof msg["StatusSeries"] === "object") {
        for (const entry in Object.values(msg["StatusSeries"])) {
            //  convert timestamp to timedelta
            let status_dt = null;
            status_dt = new Date(entry["Utc"]);

            const status_timedelta = status_dt - config.startDate;

            // Add track status or session status
            if (Object.keys(entry).includes("TrackStatus")) {
                let status_value = entry["TrackStatus"].toString();

                // convert to numeric system used by the api
                if (typeof status_value !== "number") {
                    status_value = track_status_mapping[status_value];
                }

                config.data["TrackStatus"]["Time"].append(status_timedelta);
                config.data["TrackStatus"]["Status"].append(status_value);
                config.data["TrackStatus"]["Message"].append("");
            } else if (Object.keys(entry).includes("SessionStatus")) {
                config.data["SessionStatus"]["Time"].append(status_timedelta);
                config.data["SessionStatus"]["Status"].append(entry["SessionStatus"]);
            }
        }
    }
};

// ! TODO : Collect the start time somehow
// const setStartTime = (data) => {
//     // find correct entry in series
//     const [cat, msg, dt] = d.M[0].A;
//     try {
//         for (const entry in msg["StatusSeries"]) {
//             const status = recursive_dict_get(entry, "SessionStatus");
//             if (status == "Started") {
//                 try {
//                     self._start_date = to_datetime(entry["Utc"]);
//                 } catch (err) {
//                     console.error("Error while trying to set correct session start date!");
//                 }
//             }
//             return;
//         }
//     } catch (err) {
//         for (const entry in msg["StatusSeries"].values()) {
//             const status = entry.get("SessionStatus", None);
//             if (status == "Started") {
//                 try {
//                     self._start_date = to_datetime(entry["Utc"]);
//                 } catch (err) {
//                     self.errorcount += 1;
//                     console.error("Error while trying to set correct session start date!");
//                     return;
//                 }
//             }
//         }
//     }
// };

const parseInputFile = (file) => {
    fs.readFile(file, (err, fileData) => {
        // File reading error
        if (err) {
            console.error("Error reading file:", err);
            return;
        }

        try {
            // Parse the JSON data and to formatter
            formatLiveStreamData(JSON.parse(fileData));
        } catch (err) {
            console.error("Make sure data is in json format:", err);
            console.error("Error parsing JSON data:", err);
        }
    });
};

const Main = () => {
    // Intialize values
    // TODO : Get the start data to be session Start
    config.startDate = new Date();
    config.data = {};

    // Remove default values
    const files = process.argv.slice(2);

    // Read files from process input
    if (files.length > 0) {
        files.map((file) => parseInputFile(file));
        return;
    }

    // Read files from configs
    if (config.files.length > 0) {
        config.files.map((file) => parseInputFile(file));
        return;
    }

    formatLiveStreamData(sampleData.set1);
};

Main();
