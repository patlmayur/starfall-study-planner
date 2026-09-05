const apiKey = "AIzaSyCISkVoEqCo5UycJehoHSb6MgbBp2BIT2M";
const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

async function test() {
    console.log("Listing Gemini Models...");
    try {
        const res = await fetch(url);
        const data = await res.json();
        console.log("Status:", res.status);
        if (data.models) {
            console.log("Available Models:", data.models.map(m => m.name).slice(0, 10));
        } else {
            console.log("Response:", JSON.stringify(data, null, 2));
        }
    } catch (err) {
        console.error("Fetch Error:", err.message);
    }
}

test();
