// Satu nama pendek per klub, dipakai di semua bab (hierarki, posisi, jaringan, perantara, penutup).

// Nama yang lazim dipakai penggemar, bila aturan pemangkas di bawah tidak cukup.
const LAZIM: Record<string, string> = {
	'Manchester City': 'Man City',
	'Manchester United': 'Man United',
	'Paris Saint-Germain': 'PSG',
	'Paris FC': 'Paris FC',
	'FC Barcelona': 'Barcelona',
	'Atlético de Madrid': 'Atlético',
	'Tottenham Hotspur': 'Tottenham',
	'Newcastle United': 'Newcastle',
	'Brighton & Hove Albion': 'Brighton',
	'Wolverhampton Wanderers': 'Wolves',
	'West Ham United': 'West Ham',
	'Nottingham Forest': 'Nottingham',
	'AFC Bournemouth': 'Bournemouth',
	'Bayer 04 Leverkusen': 'Leverkusen',
	'Borussia Dortmund': 'Dortmund',
	'Bayern Munich': 'Bayern',
	'Eintracht Frankfurt': 'Frankfurt',
	'1.FSV Mainz 05': 'Mainz 05',
	'1. Fußballclub Heidenheim 1846': 'Heidenheim',
	'Inter Milan': 'Inter',
	'Associazione Sportiva Roma': 'Roma',
	'Società Sportiva Lazio S.p.A.': 'Lazio',
	'Atalanta BC': 'Atalanta',
	'Parma Calcio 1913': 'Parma',
	'Como 1907': 'Como',
	'Bologna Football Club 1909': 'Bologna',
	'Pisa Sporting Club': 'Pisa',
	'RC Strasbourg Alsace': 'Strasbourg',
	'Olympique Marseille': 'Marseille',
	'Olympique Lyon': 'Lyon',
	'Sporting CP': 'Sporting',
	'GD Estoril Praia': 'Estoril',
	'CF Estrela Amadora': 'Estrela Amadora',
	'RCD Mallorca': 'Mallorca',
	'Ajax Amsterdam': 'Ajax',
	'Feyenoord Rotterdam': 'Feyenoord',
	'Twente Enschede': 'Twente',
	'Fortuna Sittardia Combinatie': 'Fortuna Sittard',
	'Club Brugge KV': 'Club Brugge',
	'BSC Young Boys': 'Young Boys',
	'Los Angeles Football Club': 'LAFC',
	'Foundation Coorperation Hana Financial Group Inc. Football Club': 'Daejeon Hana',
	'Clube de Regatas do Flamengo': 'Flamengo',
	'Cruzeiro Esporte Clube': 'Cruzeiro',
	'Fußballclub Red Bull Salzburg': 'Salzburg',
	'Hamburger SV': 'Hamburg',
	'SV Werder Bremen': 'Werder Bremen',
	'FC Basel 1893': 'Basel',
	'Fenerbahce': 'Fenerbahçe',
	'FK Mlada Boleslav': 'Mladá Boleslav',
	'Club Atlético Talleres': 'Talleres',
	'Asociación Atlética Argentinos Juniors': 'Argentinos Jrs',
	'Club Atlético Sarmiento': 'Sarmiento',
	'Olympiakos Syndesmos Filathlon Peiraios': 'Olympiacos',
	'Club Atlético River Plate': 'River Plate',
	'Club Atlético Newell’s Old Boys': 'Newell’s',
	'Club Social y Deportivo Defensa y Justicia': 'Defensa y Justicia',
	'Asociación Deportivo Pasto': 'Dep. Pasto',
	'Idrottsföreningen  Brommapojkarna': 'Brommapojkarna',
	'Athlitiki Enosi Kifisias': 'Kifisias',
	'Athlitiki Enosi Larisas': 'Larisa',
	'Deportivo Pereira': 'Pereira',
	'S. A. F. Botafogo': 'Botafogo',
	'Atlético Bucaramanga': 'Bucaramanga',
	'HNK Vukovar 1991': 'Vukovar',
	'GNK Dinamo Zagreb': 'Dinamo Zagreb',
	'Al-Shabab Club': 'Al-Shabab',
	'Club Tijuana': 'Tijuana',
	'SK Slavia Prague': 'Slavia Praha',
	'Panserraikos Serres': 'Panserraikos'
};

/** Nama resmi menjadi nama pendek: "Manchester City" → "Man City", "AS Monaco" → "Monaco". */
export const namaKlub = (nama: string) =>
	LAZIM[nama] ??
	nama
		.replace(/,? (Football Club|Futebol Clube|Club de Fútbol|S\.p\.A\.|S\.A\.D\.|a\.s\.).*$/i, '')
		.replace(/^(Futebol Clube|Football Club|Sport Lisboa e|Association Sportive|Olympique de) /i, '')
		.replace(/ (Jimnastik Kulübü|Athlitikos Omilos|Calcio|Sport Club|Foot Ball Club)$/i, '')
		.replace(/ Saudi$/, '')
		.replace(/ (FC|CF|SC|AFC|KV|BC|IF)$/, '')
		.replace(/^(FC|AC|SC|SL|AS|RC|US|ACF|SSC|LOSC|AFC) /, '')
		.trim();
