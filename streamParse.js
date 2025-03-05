const fs = require("fs");
const { parse } = require("./config");

const track_status_mapping = {
    AllClear: "1",
    Yellow: "2",
    SCDeployed: "4",
    Red: "5",
    VSCDeployed: "6",
    VSCEnding: "7",
};

let streamPath = "";
let parsePath = "";
let parseFolderPath = "";
let folderPath = "./data";
let initial = true;

let globalData = {};


const formatLiveStreamData = async (data) => {
    // TODO:  handle duplicates
    const removeDuplicates = true;
    if (!data) {
        console.error("No data");
        return;
    }

    // ? R value might be results
    // Todo: translate message
    if (data.R) {
        console.log("data.R");
        // for(const key in data.R) {
        //     // config.data[key] = [JSON.stringify(data.R[key])];
        // }
        // Parse Message
        // translateMsg([cat, msg, dt]);
        //     config.data = {
        //         ...config.data,
        //         "Results": data.R
        //     }
    }

    // Data message from singalR client and content isn't empty
    if (data.M && data.M.length > 0) {
        const translatedData = data.M.map((m) => {
            // confirma message data/attributes
            if (m.A) {
                // todo: modify dt to time-difference from start of session
                // *** this is deconstructed in order to find time differnce
                const [cat, msg, dt] = m.A;

                if (cat === 'CarData.z') console.log('trranslate msg', msg)


                // Parse Message
                return translateMsg([cat, msg, dt]);
            }
        });

        // Send to database
        return translatedData;
    }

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
        if (Object.keys(globalData).includes(cat)) {
            globalData[cat] = [...globalData[cat], [td, msg]];
        } else {
            globalData[cat] = [[td, msg]];
        }
    }
};

const parseSession = (msg) => {
    //  make sure the categories exist as we want to append to them
    if (!globalData["TrackStatus"]) {
        globalData["TrackStatus"] = { Time: [], Status: [], Message: [] };
    }
    if (!globalData["SessionStatus"]) {
        globalData["TrackStatus"] = { Time: [], Status: [] };
    }

    // Format accordingly
    // Thank you FastF1
    if (msg["StatusSeries"] && typeof msg["StatusSeries"] === "object") {
        for (const entry of Object.values(msg["StatusSeries"])) {
            //  convert timestamp to timedelta
            // let status_dt = null;
            let status_dt = new Date(entry["Utc"]);

            const status_timedelta = status_dt // - config.startDate;

            // Add track status or session status
            if (Object.keys(entry).includes("TrackStatus")) {
            let status_value = entry["TrackStatus"];

            // convert to numeric system used by the api
            if (typeof status_value !== "number") {
                status_value = track_status_mapping[status_value];
            }

            globalData["TrackStatus"]["Time"].append(status_timedelta);
            globalData["TrackStatus"]["Status"].append(status_value);
            globalData["TrackStatus"]["Message"].append("");
            } else if (Object.keys(entry).includes("SessionStatus")) {
            globalData["SessionStatus"]["Time"].append(status_timedelta);
            globalData["SessionStatus"]["Status"].append(entry["SessionStatus"]);
            }
        }
    }
};

const parseData = async (data) => {
    // console.log("Parsing data:", data);
    globalData = {}
    try {
        // Parse the JSON data and to formatter
        await formatLiveStreamData(data);
        return globalData

    } catch (err) {
        console.error("Make sure data is in json format:", err);
        console.error("Error parsing JSON data:", err);
    }
};

module.exports = {
    parseData,
};
