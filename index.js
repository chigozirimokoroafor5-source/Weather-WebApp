
import dotenv from "dotenv";
import express from "express";
import axios from "axios";

dotenv.config();
const app = express();
const port = 3000;

const API_KEY = process.env.WEATHER_API_KEY;

// OpenWeatherMap API Endpoints
const GEO_API_URL = "http://api.openweathermap.org/geo/1.0/direct";
const WEATHER_API_URL = "https://api.openweathermap.org/data/3.0/onecall";

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public")); 
app.set("view engine", "ejs"); 


function kToC(K) {
    const C = K - 273.15;
    return `${Math.round(C)}°C`;
}

function unixToDay(timestamp, format = 'short') {
    const date = new Date(timestamp * 1000);
    const options = { weekday: format === 'short' ? 'short' : 'long' };
    return date.toLocaleDateString('en-US', options);
}

// Case statement logic implemented via if/else for CSS class mapping
function mapConditionToClass(condition) {
    const text = condition.toLowerCase();
    if (text.includes('clear')) { return 'sunny'; } 
    if (text.includes('cloud')) { return 'partly_cloudy'; } 
    if (text.includes('thunder')) { return 'thundery'; } 
    if (text.includes('rain') || text.includes('drizzle')) { return 'rainy'; } 
    return 'cloudy'; 
}



// 1. Input Page Route
app.get("/", (req, res) => {
    res.render("index.ejs", { error: req.query.error });
});

// 2. Main API Chaining and Forecast Route
app.get("/forecast", async (req, res) => {
    // Use req.query for GET requests
    const location = req.query.location; 

    if (!location) {
        return res.redirect("/?error=Please%20enter%20a%20location.");
    }

    try {
        // --- STEP 1: GEOCODING (Location Name to Lat/Lon) ---
        const geoResponse = await axios.get(GEO_API_URL, {
            params: { q: location, limit: 1, appid: API_KEY },
        });

        if (geoResponse.data.length === 0) {
            return res.redirect(`/?error=Location%20'${location}'%20not%20found.`);
        }

        const { lat, lon } = geoResponse.data[0];
        const resolvedLocation = `${geoResponse.data[0].name}, ${geoResponse.data[0].country}`;


        // --- STEP 2: WEATHER FETCH (Lat/Lon to Forecast Data) ---
        const weatherResponse = await axios.get(WEATHER_API_URL, {
            params: { lat: lat, lon: lon, exclude: "hourly,minutely,alerts", appid: API_KEY },
        });

        const rawDailyData = weatherResponse.data.daily;
        const currentData = rawDailyData[0]; 

        // --- STEP 3: DATA TRANSFORMATION ---
        
        const currentConditionMain = currentData.weather[0].main;
        const weatherClass = mapConditionToClass(currentConditionMain);

        // A. Current Day Summary
        const currentSummary = {
            temp: kToC(currentData.temp.day),
            high: kToC(currentData.temp.max),
            low: kToC(currentData.temp.min),
            condition: currentData.weather[0].description,
            humidity: `${currentData.humidity}%`,
            wind: `${currentData.wind_speed} m/s`,
        };

        // B. 7-Day Forecast 
        const forecast = rawDailyData.slice(1, 8).map(day => ({
            day: unixToDay(day.dt, 'long'), 
            high: kToC(day.temp.max),
            low: kToC(day.temp.min),
            condition: day.weather[0].description,
        }));

        // --- STEP 4: RENDER THE NEW EJS PAGE (forecast.ejs) ---
        res.render("forecast.ejs", {
            weatherData: {
                location: resolvedLocation,
                current: currentSummary,
                forecast: forecast,
            },
            weatherClass: weatherClass, 
        });

    } catch (error) {
        console.error("Failed during API chain:", error.message);
        res.redirect(`/?error=Error%20fetching%20weather%20data.`);
    }
});

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});