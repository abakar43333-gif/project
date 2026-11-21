// Liste locale d'aéroports (secours si l'API Duffel ne répond pas). Format : CODE|Nom|Ville|Pays
const RAW = `KGL|Kigali International|Kigali|Rwanda
NBO|Jomo Kenyatta International|Nairobi|Kenya
MBA|Moi International|Mombasa|Kenya
EBB|Entebbe International|Entebbe / Kampala|Uganda
DAR|Julius Nyerere International|Dar es Salaam|Tanzania
JRO|Kilimanjaro International|Kilimanjaro|Tanzania
ZNZ|Abeid Amani Karume International|Zanzibar|Tanzania
ADD|Bole International|Addis Ababa|Ethiopia
BJM|Bujumbura International|Bujumbura|Burundi
FIH|N'djili International|Kinshasa|DR Congo
GOM|Goma International|Goma|DR Congo
LUN|Kenneth Kaunda International|Lusaka|Zambia
HRE|Robert Gabriel Mugabe International|Harare|Zimbabwe
JNB|O. R. Tambo International|Johannesburg|South Africa
CPT|Cape Town International|Cape Town|South Africa
DUR|King Shaka International|Durban|South Africa
LOS|Murtala Muhammed International|Lagos|Nigeria
ABV|Nnamdi Azikiwe International|Abuja|Nigeria
ACC|Kotoka International|Accra|Ghana
DKR|Blaise Diagne International|Dakar|Senegal
ABJ|Félix-Houphouët-Boigny International|Abidjan|Ivory Coast
CMN|Mohammed V International|Casablanca|Morocco
CAI|Cairo International|Cairo|Egypt
ALG|Houari Boumediene|Algiers|Algeria
TUN|Tunis-Carthage|Tunis|Tunisia
DLA|Douala International|Douala|Cameroon
LBV|Léon-Mba International|Libreville|Gabon
MPM|Maputo International|Maputo|Mozambique
WDH|Hosea Kutako International|Windhoek|Namibia
GBE|Sir Seretse Khama International|Gaborone|Botswana
MRU|Sir Seewoosagur Ramgoolam International|Mauritius|Mauritius
DXB|Dubai International|Dubai|United Arab Emirates
AUH|Zayed International|Abu Dhabi|United Arab Emirates
DOH|Hamad International|Doha|Qatar
IST|Istanbul Airport|Istanbul|Türkiye
JED|King Abdulaziz International|Jeddah|Saudi Arabia
RUH|King Khalid International|Riyadh|Saudi Arabia
LHR|Heathrow|London|United Kingdom
LGW|Gatwick|London|United Kingdom
CDG|Charles de Gaulle|Paris|France
ORY|Orly|Paris|France
BRU|Brussels Airport|Brussels|Belgium
AMS|Schiphol|Amsterdam|Netherlands
FRA|Frankfurt Airport|Frankfurt|Germany
MUC|Munich Airport|Munich|Germany
ZRH|Zurich Airport|Zurich|Switzerland
MAD|Adolfo Suárez Madrid-Barajas|Madrid|Spain
BCN|El Prat|Barcelona|Spain
FCO|Leonardo da Vinci-Fiumicino|Rome|Italy
LIS|Humberto Delgado|Lisbon|Portugal
VIE|Vienna International|Vienna|Austria
JFK|John F. Kennedy International|New York|United States
EWR|Newark Liberty International|New York|United States
IAD|Washington Dulles International|Washington|United States
ATL|Hartsfield-Jackson Atlanta International|Atlanta|United States
LAX|Los Angeles International|Los Angeles|United States
ORD|O'Hare International|Chicago|United States
YYZ|Pearson International|Toronto|Canada
DEL|Indira Gandhi International|Delhi|India
BOM|Chhatrapati Shivaji Maharaj International|Mumbai|India
BKK|Suvarnabhumi|Bangkok|Thailand
SIN|Changi|Singapore|Singapore
HKG|Hong Kong International|Hong Kong|Hong Kong
PEK|Beijing Capital International|Beijing|China
PVG|Shanghai Pudong International|Shanghai|China
CAN|Guangzhou Baiyun International|Guangzhou|China
NRT|Narita International|Tokyo|Japan
ICN|Incheon International|Seoul|South Korea
SYD|Kingsford Smith|Sydney|Australia
GRU|São Paulo-Guarulhos International|São Paulo|Brazil`;

const AIRPORTS = RAW.split("\n").map(line => {
    const [code, name, city, country] = line.split("|");
    return { code, name, city, country };
});

const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function searchLocal(query, limit = 8) {
    const q = norm(query).trim();
    if (!q) return [];
    const score = (a) => {
        if (norm(a.code) === q) return 0;
        if (norm(a.city).startsWith(q)) return 1;
        if (norm(a.code).startsWith(q)) return 2;
        if (norm(a.name).startsWith(q) || norm(a.country).startsWith(q)) return 3;
        if ([a.city, a.name, a.country].some(v => norm(v).includes(q))) return 4;
        return 99;
    };
    return AIRPORTS.map(a => ({ a, s: score(a) })).filter(x => x.s < 99)
        .sort((x, y) => x.s - y.s).slice(0, limit).map(x => x.a);
}

module.exports = { searchLocal };
