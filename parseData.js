import { data as defaultData } from "./data.js";
import fs from 'fs';

const config = {
    startDate: new Date(),
    data: {},
    topics: [
        // "Heartbeat",
        // "CarData.z",
        // "Position.z",
        "ExtrapolatedClock",
        "TopThree",
        "RcmSeries",
        "TimingStats",
        "TimingAppData",
        "WeatherData",
        "TrackStatus",
        "DriverList",
        "RaceControlMessages",
        "SessionInfo",
        "SessionData",
        "LapCount",
        "TimingData",
    ],
};

const track_status_mapping = {
    AllClear: "1",
    Yellow: "2",
    SCDeployed: "4",
    Red: "5",
    VSCDeployed: "6",
    VSCEnding: "7",
};

// const adjustVals = (elem) => {
//     elem = elem.replace("'", '"')
//             .replace('True', 'true')
//             .replace('False', 'false')
//         return elem
// }

const liveStreamData = (fileData) => {
    // console.log("fileData", fileData);
    const removeDuplicates = true;

    fileData.map((d) => {

        if (d.R) {
            console.log('weird data', JSON.stringify(d.R))
        }
        if (d.M && d.M.length > 0) {
            d.M.map(m => {
                if (m.A) {

                    const [cat, msg, dt] = d.M[0].A;
                    // todo: modify dt to time-difference from start of session
                    translateMsg([cat, msg, dt]);
                }

            })

        }
    });

    //  Interpreted from data
    console.log(
        "data",
        JSON.stringify(
            config.topics.reduce((obj, cur) => {
                obj[cur] = config.data[cur];
                return obj;
            }, {})
        )
    );

};

const translateMsg = (data) => {
    const [cat, msg, td] = data;

    if (cat === "SessionData") {
        parseSession(msg);
        // Parse session
    }

    if (!["TrackStatus", "SessionStatus"].includes(cat)) {
        // add to category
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

    if (msg["StatusSeries"] && typeof(msg["StatusSeries"]) === 'object') {
        for (const entry in Object.values(msg["StatusSeries"])) {
            // # convert timestamp to timedelta
            let status_dt = null;
            try {
                status_dt = new Date(entry["Utc"]);
            } catch (err) {}

            const status_timedelta = status_dt - config.startDate;
            // # add data to category
            if (Object.keys(entry).includes("TrackStatus")) {
                let status_value = entry["TrackStatus"].toString();

                // # convert to numeric system used by the api
                if (typeof status_value !== "number") {
                    status_value = track_status_mapping[status_value];
                }

                config.data["TrackStatus"]["Time"].append(status_timedelta);
                config.data["TrackStatus"]["Status"].append(status_value);
                config.data["TrackStatus"]["Message"].append("");
            } else if (Object.keys(entry).includes("SessionStatus")) {
                config.data["TrackStatus"]["Time"].append(status_timedelta);
                config.data["TrackStatus"]["Status"].append(entry["SessionStatus"]);
            }
        }
    }

};

// ! TODO : Handle with proper data 11am today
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

const Main = () => {
    const files = process.argv.slice(2);

    if (files.length > 0) {
        files.map(file => {
            // console.log('file', file)
            fs.readFile(file, (err, fileData) => {
                if (err) {
                  console.error('Error reading file:', err);
                  return;
                }

                console.log(fileData)

                try {
                  // Parse the JSON data into a JavaScript object
                  liveStreamData(JSON.parse(fileData))

                } catch (err) {
                    console.error('Error parsing JSON data:', err);
                }
              });
            }
        )
    }

    liveStreamData(defaultData)
}

Main()