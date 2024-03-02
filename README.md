# node-signalr

Get F1 SignalR client data

## Example Data

-
- [Markdown](https://github.com/documentationjs/documentation/blob/master/docs/NODE_API.md)
- [JSON](https://documentation.js.org/html-example/index.json)


## User Guide

Data is formatted in a specific way, because of this formatting we **strictly support .json & .txt files**
Formats we have seen include:
```
{}

{
    C: string,
    S: string,
    M: [],
}

{
    C: string,
    G: string,
    M: [] ||
        {
            H: string #hub
            M: string #method,
            A: {
                category: string #topic
                msg: any{} #msg data obj
                dt: string #date time string
            }[]
    }[]
}

{
    R: {}
    I: string
}
```


```
{
	H: The hub to invoke the method on
	M: The method to invoke
	A: The arguments to pass to the method
	I: Client side id for the request/response
}
```

Clone this repo locally for use

```sh
git@github.com:Slick-Telemetry/node-signalr.git
```

- **pnpm removes the need to include run if you are using npm switch command from pnpm to npm run**

```sh
Usage:

# generate a file and stream data to file
pnpm stream

# generate a by a specific name and stream data to that file
pnpm stream <filename.(json|txt)>

# Parse sample data provided from repo
pnpm parse

# Parse sample data provided from filename or filenames
# note: filenames can also be passed in from the config
# If filename/s provided config files are omitted
pnpm parse <filename.(json|txt)>

pnpm parse <filename1.(json|txt)> <filename2.(json|txt)> ... <filename3.(json|txt)>


Commands:
  stream [input..]  write signalr data to file
  parse [input..]    parse signalr data
```



## Config File *config.js*

We have two config settings one for *streaming* data the other for *parsing* data

### Topics

- Streaming topics are for what data you want to receive from F1
- Parsing topics are for what data you want to explore

Unless you are low are storage we recommend maintaining all streaming topics and filtering topics through parsing

```
topics: [
        "Heartbeat",
        "CarData.z",
        "Position.z",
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
    ]
```

### Timeout - Streaming only

- Timeout the time between messages before the client with shutdown streaming
- The timeout is represented in **milliseconds**
- If timeout is left null or undefined the stream will continue infinity

`timeout: 60000`

### Files - Parse only

- This is an alternative to including the your files in the terminal command
- If bash command has filename values, the config files are omitted
- Provide a list of file names, make sure file names are strings, have quotes around them

`files: [],`

## References:

- [Node F1 SignalR Endpoint](https://dweik.xyz/post/f1-signalr-endpoint/)
- [FastF1 SignalR Client](https://docs.fastf1.dev/_modules/fastf1/livetiming/client.html#SignalRClient)


## TODO: Contributing
