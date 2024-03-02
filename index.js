import axios from 'axios';
import WebSocket from 'ws';
import fs from 'fs';

let stream, socket, lastMsg = Date.now();
const timeout = 60000; // milliseconds
const filepath =`message${lastMsg}.json`;
const topics = ["Heartbeat", "CarData.z", "Position.z",
"ExtrapolatedClock", "TopThree", "RcmSeries",
"TimingStats", "TimingAppData",
"WeatherData", "TrackStatus", "DriverList",
"RaceControlMessages", "SessionInfo",
"SessionData", "LapCount", "TimingData"]

async function negotiate() {
	const hub = encodeURIComponent(JSON.stringify([{name:"Streaming"}]));
	const url = `https://livetiming.formula1.com/signalr/negotiate?connectionData=${hub}&clientProtocol=1.5`
	const resp = await axios.get(url);
	return resp;
}

async function connectwss(token, cookie) {
	const hub = encodeURIComponent(JSON.stringify([{name:"Streaming"}]));
	const encodedToken = encodeURIComponent(token);
	const url = `wss://livetiming.formula1.com/signalr/connect?clientProtocol=1.5&transport=webSockets&connectionToken=${encodedToken}&connectionData=${hub}`

    // Create file
    // fs.closeSync(fs.openSync(filepath, 'w'));

    // todo : migrate to writestream
    // todo: convert to json data form

    const p = new Promise((res, rej) => {
        const sock = new WebSocket(url, {headers: {
            'User-Agent': 'BestHTTP',
			'Accept-Encoding': 'gzip,identity',
			'Cookie': cookie
		}});


		sock.on('open', ev => {
            console.log('streaming...')

            // Return socket
            res(sock);

            // Supervise for no messages
            superviseStream(() => {
                closeStream();
            })
		});

		sock.on('message', (data) => {

            const obj = JSON.parse(data)

            // Confirm there is data from stream otherwise message is empty and stream is over
            if (Object.keys(obj).length > 0) {
                lastMsg = Date.now();
                stream.write(data + ', ')
            }


		});

	});
	return p
}

async function main() {
    lastMsg = Date.now();
    stream = fs.createWriteStream(filepath, { flag: 'wx' })
    stream.write('[')

	try {
		const resp = await negotiate();

		// console.log(resp.data);
		// console.log(resp.headers);
		socket = await connectwss(resp.data['ConnectionToken'], resp.headers['set-cookie']);

		socket.send(JSON.stringify(
			{
				"H": "Streaming",
				"M": "Subscribe",
				"A": [topics],
				"I": 1
			}
		));


	} catch(e) {
		console.error(e);
	}
}

const superviseStream = async (cb) => {
    lastMsg = Date.now();
    while (true) {
        if (timeout !== 0 && Date.now() - lastMsg > timeout) {
            console.warn(`timeout - no data for ${timeout/1000}s`)
            cb();
            return;
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
}

const closeStream = async () => {
    console.log('stream closed')
    // Close json data
    stream.write('{}]')

    // Close streams [fileStream, webSocket]
    stream.close()
    socket.close()


    // Check file to see if data === [{}]
    // if so then delete file
    const data = fs.readFileSync(filepath, 'utf8');
    if (data === '[{}]') {
        fs.unlink(filepath, (err) => {
            if (err) {
              console.error('No data, error while deleting file:', err);
              return;
            }
            console.log('No data - file deleted');
          });
    }

}

process.once("SIGTERM", async() => {
    await closeStream()
    process.exit(128); // or whatever code pertains
});
process.once("SIGINT", async() => {
    await closeStream()
    process.exit(128); // or whatever code pertains
});

main();