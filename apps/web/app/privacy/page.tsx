"use client";

import Link from "next/link";
import { useCopy } from "../../components/providers";
import { Button } from "../../components/ui/button";

export default function Privacy() {
  const copy = useCopy();
  const sections = [
    [
      copy("What we keep", "हम क्या रखते हैं", "आम्ही काय ठेवतो"),
      copy(
        "We keep the child’s first name, a child code, age band, home language, and the teacher’s learning notes. Avoid names or contact details in recordings. We do not ask for surnames, photos, or location tracking.",
        "हम बच्चे का पहला नाम, बच्चा कोड, आयु वर्ग, घर की भाषा और शिक्षक की सीखने की टिप्पणियाँ रखते हैं। रिकॉर्डिंग में नाम या संपर्क जानकारी देने से बचें। हम उपनाम, फ़ोटो या स्थान ट्रैकिंग नहीं माँगते।",
        "आम्ही मुलाचे पहिले नाव, मुलाचा कोड, वयोगट, घरची भाषा आणि शिक्षकांच्या अध्ययन नोंदी ठेवतो. ध्वनिमुद्रणात नावे किंवा संपर्क माहिती देऊ नका. आम्ही आडनाव, फोटो किंवा स्थानाचा मागोवा घेत नाही.",
      ),
    ],
    [
      copy(
        "You choose whether to share",
        "साझा करने का फैसला आपका है",
        "शेअर करायचे की नाही हे तुम्ही ठरवता",
      ),
      copy(
        "A teacher records guardian permission before making a handover. A teacher checks and approves each card. People with the active link or code can see the card. Share the code with the next teacher and keep it private.",
        "कार्ड बनाने से पहले शिक्षक अभिभावक की अनुमति दर्ज करते हैं। हर कार्ड शिक्षक जाँचकर मंज़ूर करते हैं। सक्रिय लिंक या कोड वाला व्यक्ति कार्ड देख सकता है। कोड अगले शिक्षक को दें और इसे निजी रखें।",
        "हस्तांतरणापूर्वी शिक्षक पालकांची संमती नोंदवतात. प्रत्येक कार्ड शिक्षक तपासून मंजूर करतात. सक्रिय लिंक किंवा कोड असलेल्या व्यक्तीला कार्ड दिसू शकते. कोड पुढील शिक्षकांना द्या आणि तो गोपनीय ठेवा.",
      ),
    ],
    [
      copy("Change your mind", "अपना फैसला बदलें", "निर्णय बदला"),
      copy(
        "Ask your centre to withdraw permission, stop sharing, export the record, or remove it. Links expire within seven days. A printed or downloaded copy can remain with the person who received it.",
        "अनुमति वापस लेने, साझा करना रोकने, डेटा पाने या मिटाने के लिए अपने केंद्र से कहें। लिंक सात दिनों के अंदर समाप्त हो जाते हैं। प्रिंट या डाउनलोड की गई प्रति पाने वाले के पास रह सकती है।",
        "संमती मागे घेण्यासाठी, शेअर करणे थांबवण्यासाठी, नोंद मिळवण्यासाठी किंवा हटवण्यासाठी केंद्राला सांगा. लिंक सात दिवसांच्या आत संपतात. छापलेली किंवा डाउनलोड केलेली प्रत ती मिळालेल्या व्यक्तीकडे राहू शकते.",
      ),
    ],
    [
      copy("Offline notes and processing", "ऑफ़लाइन नोट और प्रक्रिया", "ऑफलाइन नोंदी आणि प्रक्रिया"),
      copy(
        "An offline note stays on the recording device until it syncs. If your centre enables a live service, it can process audio or transcripts. Ask the centre which services are enabled before recording.",
        "ऑफ़लाइन नोट सिंक होने तक रिकॉर्डिंग वाले डिवाइस पर रहता है। केंद्र लाइव सेवा चालू करे तो वह ऑडियो या प्रतिलिपि पर प्रक्रिया कर सकती है। रिकॉर्ड करने से पहले केंद्र से पूछें कि कौन सी सेवाएँ चालू हैं।",
        "ऑफलाइन नोंद सिंक होईपर्यंत ध्वनिमुद्रण केलेल्या उपकरणावर राहते. केंद्राने बाह्य सेवा सुरू केल्यास ती ध्वनी किंवा मजकुरावर प्रक्रिया करू शकते. नोंद करण्यापूर्वी कोणत्या सेवा सुरू आहेत ते केंद्राला विचारा.",
      ),
    ],
  ];

  return (
    <div className="page narrow stack-lg">
      <h1>{copy("Privacy and your choices", "गोपनीयता और आपके विकल्प", "गोपनीयता आणि तुमचे पर्याय")}</h1>
      {sections.map(([heading, body]) => (
        <section key={heading} className="panel stack">
          <h2>{heading}</h2>
          <p>{body}</p>
        </section>
      ))}
      <div>
        <Button asChild variant="secondary">
          <Link href="/">
            {copy("Back to Shiksha Setu", "शिक्षा सेतु पर लौटें", "शिक्षा सेतूकडे परत जा")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
