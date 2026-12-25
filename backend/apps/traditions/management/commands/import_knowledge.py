"""Management command to import content/knowledge/ Markdown files into RegionalTradition, DidYouKnowFact, and KnowledgeChunk."""

from __future__ import annotations

import re
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from apps.traditions.models import DidYouKnowFact, KnowledgeChunk, RegionalTradition

STATE_HI_MAP = {
    "Pan-Indian": "अखिल भारतीय",
    "Andaman And Nicobar Islands": "अंडमान और निकोबार द्वीप समूह",
    "Andhra Pradesh": "आंध्र प्रदेश",
    "Arunachal Pradesh": "अरुणाचल प्रदेश",
    "Assam": "असम",
    "Bihar": "बिहार",
    "Chandigarh": "चंडीगढ़",
    "Chhattisgarh": "छत्तीसगढ़",
    "Dadra And Nagar Haveli And Daman And Diu": "दादरा और नगर हवेली एवं दमन और दीव",
    "Delhi": "दिल्ली",
    "Goa": "गोवा",
    "Gujarat": "गुजरात",
    "Haryana": "हरियाणा",
    "Himachal Pradesh": "हिमाचल प्रदेश",
    "Jammu And Kashmir": "जम्मू और कश्मीर",
    "Jharkhand": "झारखंड",
    "Karnataka": "कर्नाटक",
    "Kerala": "केरल",
    "Ladakh": "लद्दाख",
    "Lakshadweep": "लक्षद्वीप",
    "Madhya Pradesh": "मध्य प्रदेश",
    "Maharashtra": "महाराष्ट्र",
    "Manipur": "मणिपुर",
    "Meghalaya": "मेघालय",
    "Mizoram": "मिज़ोरम",
    "Nagaland": "नागालैंड",
    "Odisha": "ओडिशा",
    "Puducherry": "पुडुचेरी",
    "Punjab": "पंजाब",
    "Rajasthan": "राजस्थान",
    "Sikkim": "सिक्किम",
    "Tamil Nadu": "तमिलनाडु",
    "Telangana": "तेलंगाना",
    "Tripura": "त्रिपुरा",
    "Uttar Pradesh": "उत्तर प्रदेश",
    "Uttarakhand": "उत्तराखंड",
    "West Bengal": "पश्चिम बंगाल",
}

DOMAIN_HI_PREFIX = {
    "rituals": "रीति-रिवाज",
    "food": "पारंपरिक भोजन",
    "clothing": "पारंपरिक वेशभूषा",
}

CURATED_DYK_FACTS: list[dict[str, str]] = [
    {
        "slug": "dyk-satyameva-jayate-mundaka",
        "title": "National Motto from the Mundaka Upanishad",
        "title_hi": "मुंडक उपनिषद से राष्ट्रीय आदर्श वाक्य",
        "category": "Texts & Ideas",
        "category_hi": "ग्रंथ एवं विचार",
        "region": "Pan-Indian",
        "fact": "India’s national motto 'Satyameva Jayate' ('Truth alone triumphs') comes verbatim from verse 3.1.6 of the Mundaka Upanishad.",
        "fact_hi": "भारत का राष्ट्रीय आदर्श वाक्य 'सत्यमेव जयते' (केवल सत्य की ही विजय होती है) मुंडक उपनिषद के मंत्र 3.1.6 से लिया गया है।",
        "detail": "Adopted in 1950 beneath the Lion Capital of Ashoka; the verse teaches that steady truth—not mere assertion—is the foundation of harmony.",
        "detail_hi": "1950 में अशोक स्तंभ के नीचे अपनाया गया; यह मंत्र सिखाता है कि निरंतर सत्य आचरण ही समाज की आधारशिला है।",
        "source_label": "Mundaka Upanishad 3.1.6 (did_you_know.md)",
        "source_label_hi": "मुंडक उपनिषद 3.1.6",
    },
    {
        "slug": "dyk-vasudhaiva-kutumbakam-maha-up",
        "title": "Vasudhaiva Kutumbakam at Parliament",
        "title_hi": "संसद में अंकित वसुधैव कुटुम्बकम्",
        "category": "Texts & Ideas",
        "category_hi": "ग्रंथ एवं विचार",
        "region": "Pan-Indian",
        "fact": "'Vasudhaiva Kutumbakam' ('The world is one family') originates in Maha Upanishad 6.71–72 and is engraved at India’s Parliament entrance.",
        "fact_hi": "'वसुधैव कुटुम्बकम्' (संपूर्ण विश्व एक परिवार है) महा उपनिषद 6.71–72 से लिया गया है और भारतीय संसद के प्रवेश द्वार पर अंकित है।",
        "detail": "In its original dialogue, the verse contrasts small-minded 'mine vs. yours' thinking with wide-hearted generosity toward all.",
        "detail_hi": "मूल संवाद में यह श्लोक संकीर्ण 'मेरा-तेरा' भेदभाव के विपरीत उदार हृदय की विशालता को दर्शाता है।",
        "source_label": "Maha Upanishad 6.71–72 (did_you_know.md)",
        "source_label_hi": "महा उपनिषद 6.71–72",
    },
    {
        "slug": "dyk-vedic-ghana-patha-unesco",
        "title": "Acoustic Cryptography of Vedic Chanting",
        "title_hi": "वेद मंत्रों के संरक्षण की गणितीय पाठ-पद्धति",
        "category": "Oral Heritage",
        "category_hi": "मौखिक विरासत",
        "region": "Pan-Indian",
        "fact": "Before writing, Vedic scholars preserved every vowel pitch and syllable across millennia using eleven interlocking recitation patterns culminating in Ghana Patha.",
        "fact_hi": "लेखन से पूर्व वैदिक विद्वानों ने जटा, क्रम और घन-पाठ जैसी ग्यारह जटिल गणितीय पाठ-विधियों से हजारों वर्षों तक हर स्वर और अक्षर को अक्षुण्ण रखा।",
        "detail": "UNESCO proclaimed the Tradition of Vedic Chant a Masterpiece of the Oral and Intangible Heritage of Humanity in 2003.",
        "detail_hi": "इस अद्वितीय ध्वनि-सटीकता के कारण यूनेस्को ने 2003 में वैदिक मंत्रोच्चार को मानवता की अमूर्त सांस्कृतिक विरासत घोषित किया।",
        "source_label": "UNESCO Intangible Cultural Heritage 2003 (did_you_know.md)",
        "source_label_hi": "यूनेस्को अमूर्त सांस्कृतिक विरासत 2003",
    },
    {
        "slug": "dyk-three-hundred-ramayanas",
        "title": "Plural Ramayanas Across Languages & Faiths",
        "title_hi": "अनेक भाषाओं और परंपराओं में रामायण की विविधता",
        "category": "Texts & Epics",
        "category_hi": "महाकाव्य परंपरा",
        "region": "Pan-Indian",
        "fact": "Alongside Valmiki’s Sanskrit Ramayana and Tulsidas’s Ramcharitmanas, India preserved hundreds of tellings—including Tamil Ramavataram, Jain Paumachariya, and Buddhist Dasaratha Jataka.",
        "fact_hi": "वाल्मीकि रामायण और रामचरितमानस के साथ-साथ तमिल रामावतारम्, बंगाली कृत्तिवासी, जैन पउमचरिय और बौद्ध दशरथ जातक जैसी सैकड़ों कथा-धाराएँ जीवित रहीं।",
        "detail": "Scholar A.K. Ramanujan’s essay 'Three Hundred Ramayanas' traced how regional poetry and folk theater reimagined the epic’s ethical dilemmas.",
        "detail_hi": "विद्वान ए.के. रामानुजन के निबंध 'थ्री हंड्रेड रामायणज' ने दर्शाया कि कैसे प्रत्येक अंचल ने इस महाकाव्य को अपनी लोक-संस्कृति में संजोया।",
        "source_label": "A.K. Ramanujan, Three Hundred Ramayanas (did_you_know.md)",
        "source_label_hi": "ए.के. रामानुजन, थ्री हंड्रेड रामायणज",
    },
    {
        "slug": "dyk-regional-new-years-panchanga",
        "title": "India’s Many Regional New Years",
        "title_hi": "भारत के अनेक क्षेत्रीय नववर्ष",
        "category": "Calendars",
        "category_hi": "पंचांग एवं ऋतु",
        "region": "Pan-Indian",
        "fact": "Instead of one date, India welcomes seasonal New Years via Ugadi (six-flavor pachadi), Tamil Puthandu, Kerala Vishu Kani, Bengal Pohela Boishakh (Halkhata), and Gujarat Bestu Baras.",
        "fact_hi": "एक तिथि के बजाय भारत में उगादि, तमिल पुथांडु, केरल विशु कनि, बंगाल पोइला बैसाख और गुजरात बेस्तु बरस के रूप में अलग-अलग ऋतु नववर्ष मनाए जाते हैं।",
        "detail": "Ugadi Pachadi intentionally blends sweet, sour, salty, bitter, pungent, and astringent flavors to remind families of life’s mixed experiences.",
        "detail_hi": "उगादि पचड़ी में छह स्वादों (मीठा, खट्टा, नमकीन, कड़वा, तीखा, कसैला) का मिश्रण जीवन के हर अनुभव को सहजता से स्वीकारने का प्रतीक है।",
        "source_label": "Regional Differences & Did You Know Archive",
        "source_label_hi": "क्षेत्रीय परंपरा एवं पंचांग अभिलेख",
    },
    {
        "slug": "dyk-amanta-vs-purnimanta",
        "title": "Why Lunar Month Names Shift by 15 Days Across India",
        "title_hi": "उत्तर व दक्षिण भारत में चंद्र मास के नामों में 15 दिन का अंतर क्यों है",
        "category": "Calendars",
        "category_hi": "पंचांग एवं ऋतु",
        "region": "Pan-Indian",
        "fact": "Maharashtra, Karnataka, Andhra, and Telangana use the Amanta lunar system (month ends on Amavasya), while UP, Bihar, Punjab, and Rajasthan use Purnimanta (ends on Purnima)—shifting month names during the dark fortnight.",
        "fact_hi": "महाराष्ट्र, कर्नाटक व तेलुगु भाषी राज्यों में मास अमावस्या (अमान्त) पर समाप्त होता है, जबकि उत्तर भारत में पूर्णिमा (पूर्णिमान्त) पर—जिससे कृष्ण पक्ष के नाम 15 दिन भिन्न होते हैं।",
        "detail": "Even so, both systems agree on the exact full-moon and new-moon festival days!",
        "detail_hi": "इस अंतर के बावजूद दोनों पंचांग पूर्णिमा और अमावस्या के प्रमुख पर्वों की तिथि पर एकमत रहते हैं।",
        "source_label": "P.V. Kane, History of Dharmaśāstra Vol. V (regional_differences.md)",
        "source_label_hi": "धर्मशास्त्र का इतिहास भाग 5 (क्षेत्रीय परंपराएँ)",
    },
    {
        "slug": "dyk-dhaka-malmal-woven-wind",
        "title": "Historic Muslin Known as 'Woven Wind'",
        "title_hi": "ढाका की ऐतिहासिक मलमल — 'बुनी हुई हवा'",
        "category": "Crafts & Textiles",
        "category_hi": "हस्तशिल्प एवं वस्त्र",
        "region": "West Bengal",
        "fact": "Handspun Bengal Malmal (muslin) was woven so fine from delicate riverside cotton that a full yardage length could pass through a small signet ring.",
        "fact_hi": "बंगाल की ऐतिहासिक हाथ से कती मलमल इतनी सूक्ष्म होती थी कि पूरा थान एक अंगूठी के भीतर से निकल सकता था।",
        "detail": "Alongside Gujarat’s double-ikat Patan Patola, Madhya Pradesh’s Chanderi, and Varanasi’s Banarasi brocade, Indian looms anchored Indian Ocean trade.",
        "detail_hi": "गुजरात के पाटन पटोला, मध्य प्रदेश की चंदेरी और बनारसी ज़री के साथ भारतीय वस्त्र विश्व व्यापार के प्रमुख केंद्र थे।",
        "source_label": "Indian Textile History Archive (did_you_know.md)",
        "source_label_hi": "भारतीय वस्त्र इतिहास अभिलेख",
    },
    {
        "slug": "dyk-stepwells-baoris-pushkarinis",
        "title": "Subterranean Stepwells & Temple Reservoirs",
        "title_hi": "बावड़ियाँ, वाव और मंदिर पुष्करिणी जल-संरक्षण",
        "category": "Architecture",
        "category_hi": "स्थापत्य एवं जल-विज्ञान",
        "region": "Gujarat & Rajasthan",
        "fact": "Western India’s stepwells (Rajasthan Baoris like Chand Baori; Gujarat Vavs like Rani ki Vav) doubled as cool subterranean community shelters and year-round groundwater tanks.",
        "fact_hi": "राजस्थान की बावड़ियाँ (चांद बावड़ी) और गुजरात की वाव (रानी की वाव) वर्ष भर भूजल संरक्षण के साथ यात्रियों के लिए शीतल सामुदायिक विश्राम स्थल भी थीं।",
        "detail": "Across South India, stone-stepped temple Pushkarinis and Kalyanis harvested monsoon runoff to stabilize urban water tables.",
        "detail_hi": "दक्षिण भारत में मंदिरों की सीढ़ीदार पुष्करिणियाँ और कल्याणियाँ मानसूनी वर्षा जल संचय का प्रमुख माध्यम थीं।",
        "source_label": "Archaeological Water Architecture Archive (did_you_know.md)",
        "source_label_hi": "भारतीय जल-स्थापत्य अभिलेख",
    },
    {
        "slug": "dyk-kolam-pancha-mahabhuta",
        "title": "Kolam & Rangoli Originally Fed Ants and Birds",
        "title_hi": "चावल के आटे का कोलम — जीव-दया का दैनिक संस्कार",
        "category": "Daily Rituals",
        "category_hi": "दैनिक संस्कार",
        "region": "Tamil Nadu",
        "fact": "Traditional morning Kolam, Muggu, Alpana, and Mandana thresholds were drawn with coarse rice flour—practising Pancha Mahabhuta Seva by feeding ants and sparrows before the family ate.",
        "fact_hi": "पारंपरिक कोलम, मुग्गु और अल्पना मोटे चावल के आटे से बनाए जाते थे ताकि परिवार के भोजन से पहले चींटियों और पक्षियों को अन्न मिल सके।",
        "detail": "Meanwhile, closed-loop Pulli Kolam grids trained memory, geometric symmetry, and hand-eye focus at dawn.",
        "detail_hi": "बिंदुओं के चारों ओर एक ही लय में रेखा खींचने की पुल्ली कोलम शैली स्मृति व ज्यामितीय एकाग्रता का अभ्यास कराती थी।",
        "source_label": "Everyday Practices of India (everyday_practices.md)",
        "source_label_hi": "भारतीय दैनिक परंपरा अभिलेख",
    },
    {
        "slug": "dyk-kerala-theyyam-sarpakkavu",
        "title": "Kerala’s Living Sacred Groves & Dawn Lamps",
        "title_hi": "केरल के सर्पक्कावु और थेय्यम की जीवंत परंपरा",
        "category": "Regional Rituals",
        "category_hi": "क्षेत्रीय परंपरा",
        "region": "Kerala",
        "fact": "In northern Kerala, sacred family serpent groves (sarpakkavu) preserve untouched pockets of native biodiversity alongside the living ritual art of Theyyam.",
        "fact_hi": "उत्तरी केरल में परिवारों के पास संरक्षित 'सर्पक्कावु' (पवित्र उपवन) आज भी स्थानीय जैव-विविधता और थेय्यम लोक-अनुष्ठान की रक्षा करते हैं।",
        "detail": "Every traditional household evening also opens with lighting the tall brass nilavilakku lamp on the veranda.",
        "detail_hi": "केरल के पारंपरिक घरों में संध्या का आरंभ बरामदे में पीतल के निलविलक्कु दीपक जलाकर होता है।",
        "source_label": "Rituals of Kerala (rituals/Kerala.md)",
        "source_label_hi": "केरल के रीति-रिवाज अभिलेख",
    },
    {
        "slug": "dyk-diwali-kamasutra-nagananda",
        "title": "Autumn Lamp Festivals Before Modern Storylines",
        "title_hi": "कामसूत्र और नागानंद में प्राचीन दीपोत्सव का उल्लेख",
        "category": "Festivals",
        "category_hi": "उत्सव परंपरा",
        "region": "Pan-Indian",
        "fact": "Early Sanskrit literature—Vatsyayana’s Kamasutra ('Yaksharatri') and Harshavardhana’s 7th-century play Nagananda ('Dipapratipadotsava')—documents autumn lamp festivals centuries before unified Puranic accounts.",
        "fact_hi": "कामसूत्र ('यक्षरात्रि') और 7वीं सदी के नाटक नागानंद ('दीपप्रतिपदोत्सव') में शरद ऋतु के दीप-उत्सवों का उल्लेख शताब्दियों पहले मिलता है।",
        "detail": "Across India today, Diwali simultaneously celebrates Rama’s return, Naraka Chaturdashi, Kali Puja, King Bali (Balipadyami), and Gujarat’s Bestu Baras.",
        "detail_hi": "आज भारत में दीपावली राम-स्वागत, नरक चतुर्दशी, काली पूजा, बलिपाद्यमी और गुजरात के बेस्तु बरस के रूप में मनाई जाती है।",
        "source_label": "Kamasutra 1.4; Nagananda (myths_and_misconceptions.md)",
        "source_label_hi": "कामसूत्र 1.4 एवं नागानंद (मिथक एवं तथ्य)",
    },
    {
        "slug": "dyk-tamil-kongu-arumaikkarar",
        "title": "Community Elder-Led Weddings in Western Tamil Nadu",
        "title_hi": "कोंगु वेल्लालर विवाह में समुदाय के बुजुर्ग पुरोहित",
        "category": "Regional Rituals",
        "category_hi": "क्षेत्रीय परंपरा",
        "region": "Tamil Nadu",
        "fact": "In western Tamil Nadu’s Kongu Vellalar tradition, weddings are officiated by a respected married community elder ('Arumaikkarar') rather than Brahmin priests, including Nattukal hero-stone worship.",
        "fact_hi": "पश्चिमी तमिलनाडु के कोंगु वेल्लालर विवाह में कर्मकांड किसी पंडित के बजाय समाज के सम्मानित विवाहित बुजुर्ग ('अरुमैक्करर') द्वारा संपन्न कराए जाते हैं।",
        "detail": "Across Tamil Nadu, lineages also distinguish clan deities (Kuladeivam) with distinct Thali pendants and annual temple journeys.",
        "detail_hi": "साथ ही तमिलनाडु में परिवार अपने कुलदेवता (कुलदैवम) के मंदिरों से थाली के विशिष्ट प्रतीकों के माध्यम से जुड़े रहते हैं।",
        "source_label": "Rituals of Tamil Nadu (rituals/Tamil_Nadu.md)",
        "source_label_hi": "तमिलनाडु के रीति-रिवाज अभिलेख",
    },
    {
        "slug": "dyk-up-sohar-matkor-kohbar",
        "title": "Oral Song & Wall Art in Gangetic Weddings",
        "title_hi": "अवध और पूर्वांचल में सोहर, मटकोर और कोहबर की लोक-कला",
        "category": "Regional Rituals",
        "category_hi": "क्षेत्रीय परंपरा",
        "region": "Uttar Pradesh",
        "fact": "Across eastern UP and Bihar, childbirth opens with Sohar folk songs while weddings begin with Matkor (bringing sacred soil to sanctify the hearth) and painted Kohbar bridal chambers.",
        "fact_hi": "पूर्वी उत्तर प्रदेश और बिहार में शिशु जन्म पर सोहर गीत गाए जाते हैं, तथा विवाह की शुरुआत मटकोर (पवित्र मिट्टी लाने) और चित्रित कोहबर कक्ष से होती है।",
        "detail": "Lotus, bamboo, peacock, and Gauri-Shankar motifs inside Kohbar murals symbolize enduring kinship and ecological abundance.",
        "detail_hi": "कोहबर के भित्तिचित्रों में कमल, बांस और मोर के प्रतीक परिवार की समृद्धि और निरंतरता का संदेश देते हैं।",
        "source_label": "Rituals of Uttar Pradesh (rituals/Uttar_Pradesh.md)",
        "source_label_hi": "उत्तर प्रदेश के रीति-रिवाज अभिलेख",
    },
    {
        "slug": "dyk-nagara-dravida-vesara",
        "title": "Three Classical Indian Temple Architectures",
        "title_hi": "भारतीय मंदिर स्थापत्य की तीन प्रमुख शैलियाँ",
        "category": "Architecture",
        "category_hi": "स्थापत्य एवं शिल्प",
        "region": "Pan-Indian",
        "fact": "Agama and Shilpa manuals shaped three iconic temple grammars: northern curvilinear Nagara shikharas (Khajuraho, Konark), southern stepped Dravida vimanas (Thanjavur), and Deccan Vesara synthesis (Belur-Halebidu).",
        "fact_hi": "आगम और शिल्प शास्त्रों ने मंदिर निर्माण की तीन शैलियाँ गढ़ीं: उत्तर की नागर (खजुराहो, कोणार्क), दक्षिण की द्रविड़ (तंजावुर) और दक्कन की वेसर शैली (बेलूर-हलेबिदु)।",
        "detail": "Every shrine is aligned along a sacred geometric grid (Vastu Purusha Mandala) centered on the quiet garbhagriha sanctum.",
        "detail_hi": "प्रत्येक मंदिर को 'वास्तु पुरुष मंडल' की ज्यामितीय योजना पर शांत गर्भगृह के चारों ओर निर्मित किया जाता है।",
        "source_label": "Agamas and Temple Traditions (Agamas_and_Temple_Traditions.md)",
        "source_label_hi": "आगम एवं मंदिर परंपरा अभिलेख",
    },
]


def _parse_markdown_document(md_path: Path) -> dict:
    """Parse structured Forgotten India Markdown into metadata, overview, sections, and related links."""
    raw = md_path.read_text(encoding="utf-8").strip()
    lines = raw.splitlines()

    title = md_path.stem.replace("_", " ").strip()
    category = ""
    region = "Pan-Indian"
    also_known = ""
    related_pages = ""
    overview_lines: list[str] = []
    sections: list[dict[str, str]] = []
    current_heading = ""
    current_lines: list[str] = []
    in_header = True

    def _flush() -> None:
        nonlocal current_heading, current_lines, related_pages
        body = "\n".join(current_lines).strip()
        if not current_heading:
            return
        lowered = current_heading.lower()
        if lowered == "overview":
            if body:
                overview_lines.append(body)
        elif lowered == "related pages":
            related_pages = re.sub(r"^See also:\s*", "", body, flags=re.IGNORECASE).strip()
        elif body:
            sections.append({"heading": current_heading, "body": body})

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("# ") and in_header:
            title = stripped[2:].strip()
            continue
        if stripped.startswith("## "):
            in_header = False
            _flush()
            current_heading = stripped[3:].strip()
            current_lines = []
            continue
        if in_header:
            if stripped.lower().startswith("category:"):
                category = stripped.split(":", 1)[1].strip()
            elif stripped.lower().startswith("region:"):
                region = stripped.split(":", 1)[1].strip() or "Pan-Indian"
            elif stripped.lower().startswith("also known as:"):
                also_known = stripped.split(":", 1)[1].strip()
            elif stripped.lower().startswith("last updated:"):
                continue
            elif stripped:
                overview_lines.append(stripped)
        else:
            current_lines.append(line)

    _flush()

    overview = "\n\n".join(overview_lines).strip()
    if not overview and sections:
        overview = sections[0]["body"]

    return {
        "title": title,
        "category": category,
        "region": region,
        "also_known": also_known,
        "overview": overview,
        "sections": sections,
        "related_pages": related_pages,
        "full_text": raw,
    }


def _chunk_text(text: str, max_chars: int = 850) -> list[str]:
    """Split long section paragraphs into clean retrieval-sized chunks (~600-900 chars)."""
    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text.strip()) if p.strip()]
    chunks: list[str] = []
    buf = ""
    for para in paragraphs:
        if len(para) > max_chars:
            if buf:
                chunks.append(buf)
                buf = ""
            sentences = re.split(r"(?<=[।.!?])\s+", para)
            s_buf = ""
            for sent in sentences:
                if len(s_buf) + len(sent) + 1 <= max_chars:
                    s_buf = f"{s_buf} {sent}".strip()
                else:
                    if s_buf:
                        chunks.append(s_buf)
                    s_buf = sent
            if s_buf:
                chunks.append(s_buf)
        elif len(buf) + len(para) + 2 <= max_chars:
            buf = f"{buf}\n\n{para}".strip()
        else:
            if buf:
                chunks.append(buf)
            buf = para
    if buf:
        chunks.append(buf)
    return chunks


class Command(BaseCommand):
    help = "Import content/knowledge/ Markdown files into RegionalTradition, DidYouKnowFact, and KnowledgeChunk."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "knowledge_dir",
            nargs="?",
            default=None,
            help="Path to knowledge directory (defaults to project_root/content/knowledge).",
        )

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        root = Path(options["knowledge_dir"] or (settings.PROJECT_ROOT / "content" / "knowledge"))
        if not root.exists():
            raise CommandError(f"Knowledge directory not found: {root}")

        md_files = sorted(root.rglob("*.md"))
        if not md_files:
            raise CommandError(f"No Markdown files found under: {root}")

        regional_rows: list[RegionalTradition] = []
        chunk_rows: list[KnowledgeChunk] = []
        chunk_order = 0
        regional_order = 0

        for md_path in md_files:
            rel = md_path.relative_to(root).as_posix()
            parts = rel.split("/")
            parsed = _parse_markdown_document(md_path)

            if parts[0] == "website":
                scope = KnowledgeChunk.Scope.WEBSITE
                domain = "website"
                region = "Platform"
            else:
                scope = KnowledgeChunk.Scope.TRADITIONS
                region = parsed["region"] or "Pan-Indian"
                if len(parts) >= 3 and parts[1] in ("rituals", "food", "clothing", "spiritual_texts"):
                    domain = parts[1]
                else:
                    domain = slugify(md_path.stem).replace("-", "_")

            if domain in ("rituals", "food", "clothing") or rel in (
                "traditions/everyday_practices.md",
                "traditions/regional_differences.md",
                "traditions/Agamas_and_Temple_Traditions.md",
                "traditions/myths_and_misconceptions.md",
            ):
                regional_order += 1
                reg_domain = domain if domain in ("rituals", "food", "clothing") else RegionalTradition.Domain.OVERVIEW
                reg_slug = slugify(f"{reg_domain}-{parsed['region']}-{md_path.stem}")[:155]
                region_hi = STATE_HI_MAP.get(parsed["region"], parsed["region"])
                if reg_domain in DOMAIN_HI_PREFIX and parsed["region"] in STATE_HI_MAP:
                    title_hi = f"{region_hi}: {DOMAIN_HI_PREFIX[reg_domain]}"
                else:
                    title_hi = parsed["title"]

                regional_rows.append(
                    RegionalTradition(
                        slug=reg_slug,
                        domain=reg_domain,
                        region=parsed["region"] or "Pan-Indian",
                        title=parsed["title"][:220],
                        title_hi=title_hi[:220],
                        also_known=parsed["also_known"][:300],
                        overview=parsed["overview"],
                        sections=parsed["sections"],
                        related_pages=parsed["related_pages"][:500],
                        source_file=rel[:250],
                        order=regional_order,
                    )
                )

            if parsed["overview"]:
                for idx, chunk_text in enumerate(_chunk_text(parsed["overview"]), start=1):
                    chunk_order += 1
                    c_slug = slugify(f"{rel}-overview-{idx}")[:175]
                    chunk_rows.append(
                        KnowledgeChunk(
                            slug=c_slug,
                            scope=scope,
                            domain=domain[:80],
                            region=region[:120],
                            title=parsed["title"][:220],
                            section_heading="Overview",
                            source_label=f"{parsed['title']} ({rel})"[:250],
                            content=chunk_text,
                            order=chunk_order,
                        )
                    )

            for sec in parsed["sections"]:
                for idx, chunk_text in enumerate(_chunk_text(sec["body"]), start=1):
                    chunk_order += 1
                    c_slug = slugify(f"{rel}-{sec['heading']}-{idx}")[:175]
                    # Guarantee uniqueness if two section headings collide after slugify
                    if any(existing.slug == c_slug for existing in chunk_rows[-5:]):
                        c_slug = f"{c_slug[:165]}-{chunk_order}"
                    chunk_rows.append(
                        KnowledgeChunk(
                            slug=c_slug,
                            scope=scope,
                            domain=domain[:80],
                            region=region[:120],
                            title=parsed["title"][:220],
                            section_heading=sec["heading"][:220],
                            source_label=f"{parsed['title']} — {sec['heading']}"[:250],
                            content=chunk_text,
                            order=chunk_order,
                        )
                    )

        # Deduplicate slugs cleanly in case a long filename + heading collided after truncation
        seen_reg_slugs: set[str] = set()
        deduped_regional: list[RegionalTradition] = []
        for row in regional_rows:
            slug = row.slug
            if slug in seen_reg_slugs:
                slug = f"{slug[:145]}-{row.order}"
                row.slug = slug
            seen_reg_slugs.add(slug)
            deduped_regional.append(row)

        seen_chunk_slugs: set[str] = set()
        deduped_chunks: list[KnowledgeChunk] = []
        for row in chunk_rows:
            slug = row.slug
            if slug in seen_chunk_slugs:
                slug = f"{slug[:165]}-{row.order}"
                row.slug = slug
            seen_chunk_slugs.add(slug)
            deduped_chunks.append(row)

        RegionalTradition.objects.all().delete()
        RegionalTradition.objects.bulk_create(deduped_regional, batch_size=100)

        KnowledgeChunk.objects.all().delete()
        KnowledgeChunk.objects.bulk_create(deduped_chunks, batch_size=250)

        dyk_objects: list[DidYouKnowFact] = []
        for order_idx, item in enumerate(CURATED_DYK_FACTS, start=1):
            dyk_objects.append(DidYouKnowFact(order=order_idx, **item))
        DidYouKnowFact.objects.all().delete()
        DidYouKnowFact.objects.bulk_create(dyk_objects, batch_size=50)

        self.stdout.write(
            self.style.SUCCESS(
                f"Imported knowledge corpus from {len(md_files)} file(s): "
                f"{len(deduped_regional)} regional tradition(s), "
                f"{len(dyk_objects)} Did You Know fact(s), "
                f"{len(deduped_chunks)} RAG chunk(s)."
            )
        )
