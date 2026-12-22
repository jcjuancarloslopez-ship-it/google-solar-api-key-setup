# Roof Measure

Type an address and get roof area, squares, pitch and direction for each roof section, with an aerial photo.

## Set up

1. Install Node.js 18 or newer from nodejs.org.
2. In Google Cloud, enable **Solar API**, **Geocoding API** and **Maps Static API**, and restrict your key to those three.
3. Copy `.env.example` to a new file named `.env` and put your key after `GOOGLE_API_KEY=`.
4. In this folder run `npm start`, then open http://localhost:3000.

Without a key, "Try the sample" still works.

Each new address makes one request to each of the three APIs (coordinates skip geocoding). Set daily quotas in Google Cloud to cap spending.

## Limits

- No ridge, hip, valley, eave or rake lengths.
- Some buildings have no data, and recent roof changes may not show.
- It runs only on your computer. Add a login before putting it online, or strangers can spend your quota.
