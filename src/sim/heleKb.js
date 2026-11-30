// Hele AI's knowledge base (PLAN.md Section 5.10, PAT-A-02, PAT-A-03): what the hele_chat edge function would retrieve from.
// Every answer is general and non-diagnostic, gives no dose and no medicine advice, and invents no medical number. Each is
// written in English and in Filipino, and each ends with a handoff to the barangay chat or to booking (added by
// withHandoff, so the line is the same everywhere). The content is for the owner and a clinician to review before any real
// use (risk R-11). terms are what a question is matched on, in both languages and in Taglish, written as the matcher
// reads them (lower case, no accents, hyphens as spaces); the matcher is lib/hele.js.
//
// area: 'pregnancy' (common pregnancy questions), 'app' (app help) or 'smalltalk' (a greeting, thanks).
// chip: shown as a suggested question. question: what the chip says and sends. minScore: the least that answers (smalltalk is short).

export const HELE_KB = [
  // ---------- Common pregnancy questions ----------
  {
    id: 'healthy-eating',
    area: 'pregnancy',
    chip: true,
    question: { en: 'What should I eat while pregnant?', fil: 'Ano ang dapat kong kainin habang buntis?' },
    answer: {
      en: 'Try to eat a variety of foods each day: rice or other grains, vegetables, fruit, fish, eggs or beans, and some milk or other dairy if you can. Eat regular meals and snacks, wash fruit and vegetables well, and cook meat, fish and eggs through. Your health worker can tell you what suits you best.',
      fil: 'Subukang kumain ng iba’t ibang pagkain araw-araw: kanin o iba pang butil, gulay, prutas, isda, itlog o beans, at gatas kung kaya. Kumain sa tamang oras, hugasang mabuti ang prutas at gulay, at lutuing mabuti ang karne, isda at itlog. Masasabi ng health worker mo kung ano ang pinakaangkop sa iyo.',
    },
    terms: ['what should i eat', 'ano ang kakainin', 'dapat kainin', 'eat*', 'eating*', 'food*', 'diet*', 'meals', 'nutrition*', 'healthy eating', 'kumain*', 'kainin*', 'pagkain*', 'masustansya*', 'nutrisyon*'],
  },
  {
    id: 'vitamins',
    area: 'pregnancy',
    chip: true,
    question: { en: 'Do I need prenatal vitamins and folic acid?', fil: 'Kailangan ko ba ng prenatal vitamins at folic acid?' },
    answer: {
      en: 'Many pregnant women are given prenatal vitamins, and folic acid is part of good care before and during pregnancy. Your midwife or health worker will tell you which ones to take, how much and for how long, so please follow what they give you and do not add others on your own.',
      fil: 'Maraming buntis ang binibigyan ng prenatal vitamins, at bahagi ng mabuting pag-aalaga ang folic acid bago at habang buntis. Ang midwife o health worker mo ang magsasabi kung alin ang iinumin, gaano karami at gaano katagal, kaya sundin ang ibinigay nila at huwag magdagdag ng iba nang mag-isa.',
    },
    terms: ['prenatal vitamins', 'folic acid', 'folic*', 'folate*', 'vitamin*', 'vitamins*', 'supplement*', 'supplements*', 'bitamina*'],
  },
  {
    id: 'nausea',
    area: 'pregnancy',
    chip: true,
    question: { en: 'What can I do about morning sickness?', fil: 'Ano ang puwede kong gawin sa pagduduwal at pagsusuka?' },
    answer: {
      en: 'Nausea is common, especially in the first months. It can help to eat small meals more often, sip water through the day, stay away from smells that bother you, and rest. If you cannot keep any food or water down, or you feel very weak, contact your health worker.',
      fil: 'Karaniwan ang pagduduwal, lalo na sa unang mga buwan. Makakatulong ang pagkain nang kaunti pero mas madalas, pag-inom ng tubig nang paunti-unti, pag-iwas sa amoy na ayaw mo, at pahinga. Kung wala ka nang makain o maiinom na hindi mo isinusuka, o sobrang hina na ng pakiramdam mo, kontakin ang health worker mo.',
    },
    terms: ['morning sickness', 'nausea*', 'nauseous*', 'vomit*', 'vomiting*', 'throwing up', 'pagduduwal*', 'naduduwal*', 'nasusuka*', 'pagsusuka*', 'nagsusuka*', 'hilo', 'nahihilo', 'ayaw kumain'],
  },
  {
    id: 'heartburn',
    area: 'pregnancy',
    chip: true,
    question: { en: 'What helps with heartburn?', fil: 'Ano ang makakatulong sa heartburn?' },
    answer: {
      en: 'Heartburn is common in pregnancy. Eating smaller meals, eating slowly, not lying down right after you eat, and sleeping with your head and shoulders raised on pillows can help. Please do not take any medicine for it unless your health worker tells you to.',
      fil: 'Karaniwan ang heartburn sa pagbubuntis. Makakatulong ang pagkain nang paunti-unti at dahan-dahan, ang hindi paghiga agad pagkatapos kumain, at ang pagtulog nang nakataas ang ulo at balikat sa unan. Huwag uminom ng anumang gamot dito maliban kung sinabi ng health worker mo.',
    },
    terms: ['heartburn*', 'acid reflux', 'reflux*', 'indigestion*', 'hyperacidity*', 'pangangasim*', 'nangangasim*', 'asim', 'hapdi sa dibdib', 'sunog sa dibdib'],
  },
  {
    id: 'back-pain',
    area: 'pregnancy',
    chip: false,
    question: { en: 'How can I ease back pain?', fil: 'Paano ko mababawasan ang sakit ng likod?' },
    answer: {
      en: 'Backache is common as the baby grows. Try to keep good posture, wear flat, comfortable shoes, rest when you can, and lie on your side with a pillow between your knees. If the pain is strong or does not go away, tell your health worker.',
      fil: 'Karaniwan ang pananakit ng likod habang lumalaki ang baby. Panatilihin ang tamang tindig, magsuot ng flat at komportableng sapin sa paa, magpahinga kapag kaya, at humiga nang nakatagilid na may unan sa pagitan ng tuhod. Kung matindi o hindi nawawala ang sakit, sabihin sa health worker mo.',
    },
    terms: ['back pain', 'backache*', 'sore back', 'pain in my back', 'masakit ang likod', 'sakit ng likod', 'pananakit ng likod', 'likod*'],
  },
  {
    id: 'leg-swelling',
    area: 'pregnancy',
    chip: true,
    question: { en: 'Is swelling in my legs normal?', fil: 'Normal ba ang pamamaga ng binti?' },
    answer: {
      en: 'Mild swelling of the feet and ankles is common, especially at the end of the day. Resting with your feet up, not standing for a long time, and drinking water can help. Please contact your health worker if the swelling is sudden, comes with a bad headache or blurred vision, or is only in one leg and red or painful.',
      fil: 'Karaniwan ang bahagyang pamamaga ng paa at bukung-bukong, lalo na sa dulo ng araw. Makakatulong ang pagpapahinga nang nakataas ang paa, ang hindi pagtayo nang matagal, at ang pag-inom ng tubig. Kontakin ang health worker mo kung biglaan ang pamamaga, may kasamang matinding sakit ng ulo o malabong paningin, o isang binti lang ang namamaga at namumula o masakit.',
    },
    terms: ['swelling*', 'swollen*', 'swell', 'swells', 'edema*', 'ankles*', 'ankle*', 'namamaga*', 'pamamaga*', 'namamanas*', 'manas*', 'binti*', 'bukung bukong', 'legs', 'feet'],
  },
  {
    id: 'exercise',
    area: 'pregnancy',
    chip: true,
    question: { en: 'What exercise is safe during pregnancy?', fil: 'Anong ehersisyo ang ligtas sa buntis?' },
    answer: {
      en: 'Gentle activity such as walking, light stretching and easy housework is usually fine for many pregnant women. Go at a comfortable pace, rest when you are tired, drink water, and stop if you feel dizzy, short of breath or in pain. Ask your health worker what is right for you.',
      fil: 'Para sa maraming buntis, karaniwang ayos ang banayad na galaw tulad ng paglalakad, magaan na pag-uunat at pang-araw-araw na gawaing bahay. Maglakad sa komportableng bilis, magpahinga kapag pagod, uminom ng tubig, at huminto kung nahihilo, hinihingal o may sakit. Itanong sa health worker mo kung ano ang angkop sa iyo.',
    },
    terms: ['exercise*', 'exercises*', 'exercising*', 'workout*', 'walking', 'yoga*', 'stretching', 'physical activity', 'safe movement', 'ehersisyo*', 'maglakad', 'paglalakad', 'pag uunat', 'zumba*'],
  },
  {
    id: 'sleep-position',
    area: 'pregnancy',
    chip: true,
    question: { en: 'Which sleeping position is best?', fil: 'Anong posisyon ang pinakamainam sa pagtulog?' },
    answer: {
      en: 'Many midwives suggest sleeping on your side, especially as your belly gets bigger, and a pillow between your knees or under your belly can make it more comfortable. Use the position that lets you rest well, and ask your midwife if you have questions about lying on your back.',
      fil: 'Maraming midwife ang nagmumungkahi ng pagtulog nang nakatagilid, lalo na kapag malaki na ang tiyan, at nakakatulong ang unan sa pagitan ng tuhod o sa ilalim ng tiyan. Piliin ang posisyong komportable sa iyo, at magtanong sa midwife kung may alinlangan ka tungkol sa pagtulog nang nakatihaya.',
    },
    terms: ['sleeping position', 'sleep position', 'sleep*', 'sleeping*', 'lie down', 'lying', 'insomnia*', 'tulog*', 'matulog*', 'pagtulog*', 'posisyon', 'nakatagilid', 'nakatihaya', 'makatulog*', 'puyat*'],
  },
  {
    id: 'checkup-visits',
    area: 'pregnancy',
    chip: true,
    question: { en: 'How often should I go for check-ups?', fil: 'Gaano kadalas ang check-up ko?' },
    answer: {
      en: 'Prenatal check-ups are scheduled by your health station and midwife, and the schedule can change as your pregnancy goes on. Your next visits are in the Schedule tab. Please keep your appointments even when you feel well, and ask your health worker if you are not sure when to come.',
      fil: 'Ang health station at midwife ang nagtatakda ng iskedyul ng prenatal check-up, at maaari itong magbago habang tumatagal ang pagbubuntis. Makikita ang susunod mong bisita sa tab na Iskedyul. Pumunta sa mga appointment mo kahit maayos ang pakiramdam, at magtanong sa health worker kung hindi ka sigurado kung kailan pupunta.',
    },
    terms: ['how often', 'check up', 'check ups', 'checkup', 'prenatal visit', 'prenatal care', 'visit', 'visits', 'gaano kadalas', 'kadalas*', 'ilang beses', 'konsulta', 'prenatal'],
  },
  {
    id: 'tetanus',
    area: 'pregnancy',
    chip: true,
    question: { en: 'Do I need a tetanus vaccine?', fil: 'Kailangan ko ba ng bakuna sa tetano?' },
    answer: {
      en: 'Tetanus vaccination is a regular part of prenatal care and protects both mother and baby. Your health worker will tell you if you are due and when to come, and the barangay may also hold a vaccination day: check your Schedule tab.',
      fil: 'Karaniwang bahagi ng prenatal care ang bakuna sa tetano at pinoprotektahan nito ang ina at ang sanggol. Sasabihin ng health worker mo kung kailangan mo na ito at kailan pupunta, at maaari ring may araw ng pagbabakuna sa barangay: tingnan ang tab na Iskedyul.',
    },
    terms: ['tetanus*', 'tetano*', 'vaccine*', 'vaccines*', 'vaccination*', 'vaccinated*', 'bakuna*', 'pagbabakuna*', 'magpabakuna*', 'turok', 'iturok', 'injection'],
  },
  {
    id: 'breastfeeding',
    area: 'pregnancy',
    chip: true,
    question: { en: 'How do I get ready to breastfeed?', fil: 'Paano ako maghahanda sa pagpapasuso?' },
    answer: {
      en: 'Breast milk is the best first food for most babies. You can get ready by asking your health worker or midwife about it, joining a breastfeeding class or talk in your barangay, and having family support at home. After you give birth, your midwife can show you how to hold your baby and help the baby latch.',
      fil: 'Ang gatas ng ina ang pinakamainam na unang pagkain ng karamihan sa mga sanggol. Makakapaghanda ka sa pamamagitan ng pagtatanong sa health worker o midwife, pagsali sa klase o usapan tungkol sa pagpapasuso sa barangay, at pagkakaroon ng suporta ng pamilya sa bahay. Pagkatapos mong manganak, maaaring ipakita ng midwife kung paano kargahin ang sanggol at tulungan siyang dumede.',
    },
    terms: ['breastfeed*', 'breastfeeding*', 'breast milk', 'breastmilk*', 'nursing', 'latch', 'pagpapasuso*', 'magpasuso*', 'pasuso*', 'gatas ng ina', 'dede', 'magdede', 'dumede'],
  },
  {
    id: 'baby-movements',
    area: 'pregnancy',
    chip: true,
    question: { en: 'How will I know my baby’s usual movements?', fil: 'Paano ko malalaman ang karaniwang galaw ng baby ko?' },
    answer: {
      en: 'As your pregnancy goes on, you will get to know your baby’s own usual pattern of movements, including when the baby is most active. Pay attention to it each day. If you notice that the movements change, become much less, or you cannot feel them, contact your barangay health worker or midwife right away and do not wait until the next day.',
      fil: 'Habang tumatagal ang pagbubuntis, makikilala mo ang sariling karaniwang galaw ng baby mo, pati kung kailan siya pinakamalikot. Pansinin ito araw-araw. Kung napansin mong nagbago, bumaba nang husto, o hindi mo na maramdaman ang galaw, agad na kontakin ang barangay health worker o midwife at huwag nang maghintay ng kinabukasan.',
    },
    terms: ['usual movements', 'baby movements', 'baby movement', 'movement', 'movements', 'kick', 'kicks', 'kicking', 'fetal movement', 'kick count', 'galaw', 'gumagalaw', 'sipa', 'sumisipa', 'malikot', 'karaniwang galaw'],
  },
  {
    id: 'hospital-bag',
    area: 'pregnancy',
    chip: false,
    question: { en: 'What should I put in my hospital bag?', fil: 'Ano ang dapat kong ilagay sa bag para sa panganganak?' },
    answer: {
      en: 'It helps to prepare a bag ahead of your due date. Ideas: your health booklet and any papers, comfortable clothes, a towel, toiletries, clothes and a blanket for the baby, and some snacks and water. Keep your phone, a charger and the numbers of your health worker and family where you can reach them. Ask your midwife where you plan to give birth and what that place asks you to bring.',
      fil: 'Makakatulong na ihanda ang bag bago ang due date. Ilang gamit: health booklet at iba pang papeles, komportableng damit, tuwalya, gamit panlinis ng katawan, damit at kumot ng sanggol, at kaunting pagkain at tubig. Ilagay sa madaling abutin ang telepono, charger, at ang numero ng health worker at pamilya. Itanong sa midwife kung saan balak manganak at ano ang hinihiling nilang dalhin.',
    },
    terms: ['hospital bag', 'bag*', 'packing*', 'pack', 'dadalhin', 'dalhin', 'ilagay', 'gamit', 'labor bag', 'bag para sa panganganak'],
  },
  {
    id: 'hydration',
    area: 'pregnancy',
    chip: false,
    question: { en: 'How much water should I drink?', fil: 'Gaano karaming tubig ang dapat kong inumin?' },
    answer: {
      en: 'Drinking water regularly through the day is good for you and your baby. Keep a bottle with you, drink more when it is hot or after you have been active, and choose water over sweet drinks when you can. Your health worker can tell you what amount suits you. If you are vomiting a lot or cannot drink, contact your health worker.',
      fil: 'Mabuti para sa iyo at sa baby ang regular na pag-inom ng tubig buong araw. Magdala ng bote ng tubig, uminom nang mas marami kapag mainit o pagkatapos ng gawain, at piliin ang tubig kaysa matatamis na inumin kung kaya. Masasabi ng health worker mo kung gaano karami ang angkop sa iyo. Kung nagsusuka ka nang madalas o hindi makainom, kontakin ang health worker mo.',
    },
    terms: ['how much water', 'drink water', 'drinking water', 'water', 'hydration*', 'hydrated*', 'thirsty*', 'fluids', 'gaano karaming tubig', 'uminom ng tubig', 'inom ng tubig', 'pag inom ng tubig', 'tubig', 'inumin', 'uminom', 'uhaw*', 'nauuhaw*'],
  },
  {
    id: 'dental',
    area: 'pregnancy',
    chip: false,
    question: { en: 'Is it okay to see a dentist while pregnant?', fil: 'Puwede bang magpadentista kapag buntis?' },
    answer: {
      en: 'Taking care of your teeth and gums matters in pregnancy, and gums can be more tender or bleed a little when you brush. Brush gently every day, clean between your teeth, and have fewer sweet snacks. Tell your health worker if you have tooth pain, swelling, or gums that bleed a lot, and ask them where and when to see a dentist.',
      fil: 'Mahalaga ang pag-aalaga ng ngipin at gilagid habang buntis, at maaaring mas maselan ang gilagid o bahagyang dumugo kapag nagsisipilyo. Magsipilyo nang dahan-dahan araw-araw, linisin ang pagitan ng ngipin, at bawasan ang matatamis na meryenda. Sabihin sa health worker kung may masakit na ngipin, pamamaga, o gilagid na malakas dumugo, at itanong kung saan at kailan magpapadentista.',
    },
    terms: ['dentist*', 'dental*', 'teeth*', 'tooth*', 'gums', 'gum', 'toothache*', 'brushing', 'ngipin*', 'gilagid*', 'dentista*', 'magpadentista*', 'sipilyo*', 'nagsisipilyo*'],
  },
  {
    id: 'mood',
    area: 'pregnancy',
    chip: false,
    question: { en: 'Why do I feel sad or worried so often?', fil: 'Bakit madalas akong malungkot o nag-aalala?' },
    answer: {
      en: 'Mood changes are common in pregnancy and after birth: you may feel happy one moment and tearful or worried the next. Talking with someone you trust, resting, eating regularly and keeping to your routine can help. If the sadness or worry is strong, lasts, or stops you from doing your daily things, please tell your barangay health worker or midwife. If you ever feel hopeless or think about harming yourself, tell someone you trust or your health worker today.',
      fil: 'Karaniwan ang pabago-bagong mood sa pagbubuntis at pagkatapos manganak: maaaring masaya ka ngayon at maluha o balisa mamaya. Makakatulong ang pakikipag-usap sa taong pinagkakatiwalaan mo, pahinga, regular na pagkain at pagpapanatili ng karaniwang gawain. Kung malakas o tumatagal ang lungkot o pag-aalala, o hindi ka na makagawa ng pang-araw-araw na gawain, sabihin sa barangay health worker o midwife. Kung makaramdam ka ng kawalan ng pag-asa o naiisip mong saktan ang sarili mo, sabihin ito ngayon din sa taong pinagkakatiwalaan mo o sa health worker.',
    },
    terms: ['mood*', 'moods*', 'mood swings', 'sad*', 'sadness*', 'depressed*', 'depression*', 'anxious*', 'anxiety*', 'stressed*', 'stress', 'crying', 'emotional', 'lungkot*', 'malungkot*', 'nalulungkot*', 'balisa*', 'kabado', 'umiiyak', 'iyak', 'suicide*', 'kill myself*', 'harm myself*', 'hurt myself*', 'want to die*', 'mamatay*', 'magpakamatay*', 'saktan ang sarili*', 'ayaw ko nang mabuhay*'],
  },
  {
    id: 'travel',
    area: 'pregnancy',
    chip: false,
    question: { en: 'Is it safe to travel while pregnant?', fil: 'Ligtas bang bumiyahe kapag buntis?' },
    answer: {
      en: 'Short, comfortable trips are fine for many pregnant women, but it depends on how your pregnancy is going. Before you travel, especially on a long trip or by boat, ask your health worker or midwife if it is right for you. Bring your health booklet and a number to call, take breaks to walk and drink water, wear a seat belt if there is one and a life jacket on a boat, and avoid travelling alone when you are close to your due date.',
      fil: 'Para sa maraming buntis, ayos ang maiikli at komportableng biyahe, pero depende ito sa takbo ng pagbubuntis mo. Bago bumiyahe, lalo na kung mahaba o sakay ng bangka, itanong sa health worker o midwife kung angkop ito sa iyo. Dalhin ang health booklet at isang numerong matatawagan, huminto para maglakad at uminom ng tubig, magsuot ng seat belt kung mayroon at ng life jacket sa bangka, at iwasang mag-isa kapag malapit na ang due date.',
    },
    terms: ['travel*', 'travelling*', 'traveling*', 'trip*', 'journey*', 'boat*', 'ferry*', 'bus', 'biyahe*', 'bumiyahe*', 'paglalakbay*', 'bangka*', 'sasakyan', 'lakbay*', 'uuwi'],
  },

  // ---------- App help ----------
  {
    id: 'pairing',
    area: 'app',
    chip: true,
    question: { en: 'How do I pair my belt and band?', fil: 'Paano ko ipapares ang belt at band ko?' },
    answer: {
      en: 'Open the Profile tab, go to Linked devices and tap Pair. Choose your belt or band from the list by the name on the device (it starts with NL-BELT or NL-BAND), confirm the pairing and wait for it to finish. A device that already belongs to someone else cannot be paired. Keep the device close to your phone and charged.',
      fil: 'Buksan ang tab na Profile, pumunta sa Mga nakakabit na device at pindutin ang I-pair. Piliin ang belt o band mo sa listahan ayon sa pangalang nasa device (nagsisimula sa NL-BELT o NL-BAND), kumpirmahin ang pagpapares at hintaying matapos. Hindi maipares ang device na pag-aari na ng iba. Ilapit sa telepono at i-charge ang device.',
    },
    terms: ['pair*', 'pairing*', 'paired*', 'ipares*', 'ipapares*', 'pagpapares*', 'i pair', 'mag pair', 'new device', 'bagong device', 'link device', 'bluetooth*', 'nl belt', 'nl band', 'connect belt', 'connect band', 'ikabit*', 'ikonekta ang belt', 'ikonekta ang band'],
  },
  {
    id: 'check-off',
    area: 'app',
    chip: true,
    question: { en: 'Why is Check now turned off?', fil: 'Bakit naka-off ang Check now?' },
    answer: {
      en: 'Check now is turned off when something has to be put right first. The reason is written under the button. It can be that the belt or band is not connected, a device is charging, a battery is too low, or the belt has reached its limit for this hour and needs to rest. Fix what the line says and the button turns on again.',
      fil: 'Naka-off ang Check now kapag may kailangang ayusin muna. Nakasulat ang dahilan sa ilalim ng button. Maaaring hindi nakakonekta ang belt o band, nagcha-charge ang isang device, masyadong mahina ang baterya, o naabot na ng belt ang limitasyon nito para sa oras na ito at kailangang magpahinga. Ayusin ang nakasulat at mag-o-on muli ang button.',
    },
    terms: ['check now', 'turned off', 'turn off', 'disabled*', 'greyed*', 'grayed*', 'off', 'naka off', 'hindi gumagana', 'hindi mapindot', 'di mapindot', 'ayaw', 'wont start', 'cant check', 'cannot check', 'not working'],
  },
  {
    id: 'check-off-disconnected',
    area: 'app',
    chip: false,
    question: { en: 'Check now is off because the belt is not connected', fil: 'Naka-off ang Check now dahil hindi nakakonekta ang belt' },
    answer: {
      en: 'If the belt or band says Not connected, tap Connect on its row on Home and keep the device close to your phone. Check now turns on once the device is connected. If it will not connect, make sure the device is charged and switched on, then try again.',
      fil: 'Kung Hindi nakakonekta ang nakasulat sa belt o band, pindutin ang Ikonekta sa hanay nito sa Home at ilapit ang device sa telepono. Mag-o-on ang Check now kapag nakakonekta na ang device. Kung ayaw pa ring kumonekta, tiyaking naka-charge at naka-on ang device, saka subukang muli.',
    },
    terms: ['check now', 'disconnected*', 'not connected', 'connect', 'reconnect*', 'nakakonekta*', 'hindi nakakonekta', 'di nakakonekta', 'koneksyon', 'ikonekta', 'kumonekta*', 'link lost'],
  },
  {
    id: 'check-off-charging',
    area: 'app',
    chip: false,
    question: { en: 'Check now is off while my device is charging', fil: 'Naka-off ang Check now habang nagcha-charge ang device ko' },
    answer: {
      en: 'While a device is charging, Check now stays off. Unplug the charger when you are ready, wait for the device row on Home to stop showing the charging icon, then try again. You can see each device’s battery and charging state on Home.',
      fil: 'Habang nagcha-charge ang isang device, nananatiling naka-off ang Check now. Tanggalin sa charger kapag handa ka na, hintaying mawala ang icon ng charging sa hanay ng device sa Home, saka subukang muli. Makikita sa Home ang baterya at estado ng charging ng bawat device.',
    },
    terms: ['check now', 'charging*', 'charger*', 'charge', 'plugged*', 'plug', 'nagcha charge*', 'nagcharge*', 'naka charge*', 'sinusuksok*'],
  },
  {
    id: 'check-off-battery',
    area: 'app',
    chip: false,
    question: { en: 'Check now is off because the battery is too low', fil: 'Naka-off ang Check now dahil mahina ang baterya' },
    answer: {
      en: 'Check now turns off when a device battery is too low to run a check, and its row says Charge now. Charge the device, and Check now turns on again when the battery is no longer that low.',
      fil: 'Nagiging naka-off ang Check now kapag masyadong mahina ang baterya ng device para sa check, at nakasulat sa hanay nito ang I-charge na ngayon. I-charge ang device, at mag-o-on muli ang Check now kapag hindi na ganoon kababa ang baterya.',
    },
    terms: ['check now', 'battery is too low', 'battery too low', 'low battery', 'baterya*', 'battery*', 'mahina ang baterya', 'ubos ang baterya', 'battery dead', 'battery empty', 'no battery', 'cutoff*', 'charge now'],
  },
  {
    id: 'check-off-limit',
    area: 'app',
    chip: false,
    question: { en: 'Check now is off because the belt reached its limit', fil: 'Naka-off ang Check now dahil naabot ng belt ang limitasyon' },
    answer: {
      en: 'The belt keeps within a set limit of use for each hour. When that limit is reached, Check now stays off with a message, and it turns on again after the belt has rested for a while. You do not need to do anything except wait a little and try again later.',
      fil: 'May itinakdang limitasyon ang belt sa paggamit para sa bawat oras. Kapag naabot ito, nananatiling naka-off ang Check now na may mensahe, at mag-o-on muli pagkatapos magpahinga ng belt nang ilang sandali. Wala kang kailangang gawin kundi maghintay nang kaunti at subukan ulit mamaya.',
    },
    terms: ['check now', 'limit*', 'limitasyon*', 'reached its limit', 'naabot*', 'exposure*', 'rest', 'resting', 'magpahinga', 'this hour', 'oras na ito', 'cap'],
  },
  {
    id: 'reading-home',
    area: 'app',
    chip: true,
    question: { en: 'How do I read the results on my Home screen?', fil: 'Paano ko babasahin ang mga resulta sa Tahanan?' },
    answer: {
      en: 'Home shows your last check and when it was made: your baby’s heart rate with how sure the reading is, your own heart rate, your oxygen level and your skin temperature. Each one has a status with an icon and a word: Normal, Needs attention or Alert. They help you and your health worker keep watch and are not a diagnosis. If a status says Needs attention or Alert, contact your barangay health worker or midwife.',
      fil: 'Ipinapakita ng Home ang huling check mo at kung kailan ito ginawa: ang tibok ng puso ni baby kasama kung gaano kasigurado ang sukat, ang sarili mong tibok ng puso, ang oxygen level at ang temperatura ng balat mo. May status ang bawat isa na may icon at salita: Normal, Kailangan ng pansin o Alert. Tumutulong ang mga ito sa iyo at sa health worker mo na magbantay at hindi ito diagnosis. Kung Kailangan ng pansin o Alert ang status, makipag-ugnayan sa barangay health worker o midwife mo.',
    },
    terms: ['home screen', 'home results', 'read the results', 'how do i read', 'statuses*', 'status*', 'needs attention', 'normal alert', 'colors', 'colours', 'what do the results', 'resulta sa home', 'basahin', 'babasahin', 'tahanan', 'kailangan ng pansin', 'ibig sabihin ng status', 'results on my home'],
  },
  {
    id: 'unverified',
    area: 'app',
    chip: true,
    question: { en: 'Why does a reading say Unverified?', fil: 'Bakit may nakasulat na Hindi pa napatunayan sa reading?' },
    answer: {
      en: 'A baby heart rate is marked Unverified when the wrist band was not available during the check, so the app could not compare it with your own heart rate. It is still saved. For the fullest check, connect both the belt and the band before you press Check now. If you have questions about a reading itself, ask your barangay health worker.',
      fil: 'Minamarkahang Hindi pa napatunayan ang tibok ng puso ni baby kapag hindi magamit ang wrist band sa check, kaya hindi ito naikumpara ng app sa sarili mong tibok ng puso. Naka-save pa rin ito. Para sa pinakakumpletong check, ikonekta ang belt at ang band bago pindutin ang Check now. Kung may tanong ka tungkol sa mismong reading, itanong sa barangay health worker mo.',
    },
    terms: ['unverified*', 'not verified', 'hindi pa napatunayan', 'di pa napatunayan', 'napatunayan*', 'no band', 'without band', 'wrist band', 'wala ang band', 'walang band'],
  },
  {
    id: 'booking',
    area: 'app',
    chip: true,
    question: { en: 'How do I book a consultation?', fil: 'Paano ako hihiling ng konsultasyon?' },
    answer: {
      en: 'Open the Consult tab and tap Request a consultation. Choose a clinic visit or a teleconsultation, pick the day and time you prefer and write the reason. The Municipal Health Office will approve, change or decline it, and you can follow its status in the same tab. Once it is approved, it appears in your Schedule.',
      fil: 'Buksan ang tab na Konsulta at pindutin ang Humiling ng konsultasyon. Pumili ng pagbisita sa klinika o teleconsultation, piliin ang araw at oras na gusto mo at isulat ang dahilan. Ang Municipal Health Office ang mag-aapruba, magbabago o tatanggi, at masusubaybayan mo ang status nito sa parehong tab. Kapag naaprubahan, lalabas ito sa Iskedyul mo.',
    },
    terms: ['book*', 'booking*', 'appointment*', 'consultation*', 'teleconsult*', 'teleconsultation*', 'request a consultation', 'request visit', 'reserve*', 'schedule a visit', 'hiling*', 'humiling*', 'konsultasyon*', 'magpa book', 'mag book', 'magpa appointment', 'video call'],
  },
  {
    id: 'messaging',
    area: 'app',
    chip: true,
    question: { en: 'How do I message my barangay health worker or the midwife?', fil: 'Paano ako mag-me-message sa barangay health worker o midwife?' },
    answer: {
      en: 'Open the Consult tab. You will see two conversations: your barangay health team, which is always open, and the midwife, which opens when a consultation is approved and stays open for a day after the appointment. Tap one and write your message. If you are offline, your message waits on your phone and is sent when you are back online.',
      fil: 'Buksan ang tab na Konsulta. Makikita mo ang dalawang usapan: ang barangay health team, na laging bukas, at ang midwife, na nagbubukas kapag naaprubahan ang konsultasyon at nananatiling bukas sa loob ng isang araw pagkatapos ng appointment. Pindutin ang isa at isulat ang mensahe. Kung offline ka, maghihintay ang mensahe sa telepono mo at ipapadala kapag online ka na ulit.',
    },
    terms: ['message*', 'messaging*', 'chat*', 'text my', 'write to', 'contact my', 'reach my', 'mag message', 'mag me message', 'mensahe*', 'i message', 'makipag usap', 'kausapin*', 'midwife', 'barangay health worker', 'bhw'],
  },
  {
    id: 'battery-labels',
    area: 'app',
    chip: false,
    question: { en: 'What do the battery labels mean?', fil: 'Ano ang ibig sabihin ng mga label ng baterya?' },
    answer: {
      en: 'Each device row on Home shows its battery. Low battery means charge it soon, Battery critical means charge it now to keep it working, and Charge now means the device is too low to run a check until it is charged. A charging icon shows while it is plugged in.',
      fil: 'Ipinapakita ng bawat hanay ng device sa Home ang baterya nito. Ang Mahina na ang baterya ay nangangahulugang i-charge na ito sa lalong madaling panahon, ang Kritikal ang baterya ay i-charge na ngayon para gumana pa, at ang I-charge na ngayon ay masyado nang mababa ang device para sa check hangga’t hindi ito na-charge. May icon ng charging habang nakasaksak ito.',
    },
    terms: ['battery labels', 'battery label', 'battery*', 'baterya*', 'low battery', 'battery critical', 'charge now', 'charging icon', 'mahina na ang baterya', 'kritikal ang baterya', 'label ng baterya'],
  },
  {
    id: 'language',
    area: 'app',
    chip: false,
    question: { en: 'How do I change the language?', fil: 'Paano ko papalitan ang wika?' },
    answer: {
      en: 'Tap the language button at the top of the screen to switch between English and Filipino. You can also change it in Profile under Settings, and the app keeps your choice for your account.',
      fil: 'Pindutin ang button ng wika sa itaas ng screen para magpalit sa pagitan ng English at Filipino. Mapapalitan din ito sa Profile sa ilalim ng Mga setting, at tatandaan ng app ang pinili mo para sa account mo.',
    },
    terms: ['language*', 'languages*', 'english*', 'filipino*', 'tagalog*', 'change language', 'wika*', 'palitan ang wika', 'papalitan', 'ingles*'],
  },
  {
    id: 'offline',
    area: 'app',
    chip: false,
    question: { en: 'Can I use the app without internet?', fil: 'Magagamit ko ba ang app kahit walang internet?' },
    answer: {
      en: 'Yes, a lot of it. Your calendar, profile, history and these answers stay readable without internet. Checks you make and messages you write wait on your phone and are sent when you are online again, and Home shows Waiting to sync until then. Your barangay health worker sees them once they are sent.',
      fil: 'Oo, malaking bahagi nito. Nababasa pa rin kahit walang internet ang kalendaryo, profile, kasaysayan at ang mga sagot na ito. Ang mga check na ginawa at mensaheng isinulat mo ay maghihintay sa telepono at ipapadala kapag online ka na ulit, at ipapakita ng Home ang Naghihintay ma-sync hanggang noon. Makikita ng barangay health worker mo ang mga ito kapag naipadala na.',
    },
    terms: ['offline*', 'no internet', 'without internet', 'no signal', 'no data', 'waiting to sync', 'sync*', 'synced*', 'walang internet', 'walang signal', 'walang data', 'naghihintay ma sync', 'ma sync*', 'internet*'],
  },

  // ---------- A greeting and thanks ----------
  {
    id: 'greeting',
    area: 'smalltalk',
    chip: false,
    minScore: 2,
    question: { en: 'Hello', fil: 'Kumusta' },
    answer: {
      en: 'Hello! I am Hele. You can ask me about pregnancy in general or about using NurtureLink.',
      fil: 'Kumusta! Ako si Hele. Maaari kang magtanong sa akin tungkol sa pagbubuntis sa pangkalahatan o sa paggamit ng NurtureLink.',
    },
    terms: ['hello', 'hi', 'hey', 'kumusta', 'kamusta', 'good morning', 'good afternoon', 'good evening', 'magandang umaga', 'magandang hapon', 'magandang gabi', 'hola'],
  },
  {
    id: 'thanks',
    area: 'smalltalk',
    chip: false,
    minScore: 2,
    question: { en: 'Thank you', fil: 'Salamat' },
    answer: {
      en: 'You are welcome! Ask me anything else you like.',
      fil: 'Walang anuman! Magtanong ka lang ng iba pa.',
    },
    terms: ['thanks', 'thank you', 'thank', 'salamat', 'maraming salamat', 'thankyou'],
  },
];

/** The line every answer ends with: a handoff to the barangay chat or to booking (PAT-A-05). 'care' for pregnancy, 'help' for the app. */
export const HANDOFF = {
  care: {
    en: 'If you are worried or this does not get better, message your barangay health worker or book a visit with the midwife.',
    fil: 'Kung nag-aalala ka o hindi gumagaan ang pakiramdam, mag-message sa barangay health worker mo o humiling ng konsultasyon sa midwife.',
  },
  help: {
    en: 'Still stuck? Message your barangay health worker and they will help you.',
    fil: 'Nahihirapan pa rin? Mag-message sa barangay health worker mo at tutulungan ka nila.',
  },
};

/** What each danger sign is called in the urgent reply (PAT-A-04). */
export const DANGER_LABELS = {
  heavy_bleeding: { en: 'heavy bleeding', fil: 'malakas na pagdurugo' },
  severe_headache_blurred_vision: { en: 'a severe headache or blurred vision', fil: 'matinding sakit ng ulo o malabong paningin' },
  no_baby_movement: { en: 'your baby not moving', fil: 'hindi paggalaw ng baby mo' },
  convulsions: { en: 'convulsions', fil: 'kombulsyon' },
  severe_abdominal_pain: { en: 'severe pain in the belly', fil: 'matinding sakit ng tiyan' },
  trouble_breathing: { en: 'trouble breathing', fil: 'hirap sa paghinga' },
};

/** The urgent reply: it replaces the normal one. The sign comes first, then what to do now. */
export const DANGER_TEXT = {
  intro: { en: 'What you describe can be a danger sign in pregnancy:', fil: 'Ang inilalarawan mo ay maaaring panganib na senyales sa pagbubuntis:' },
  action: {
    en: 'Please get help now. Press and hold the SOS button below, or call your barangay health worker. If you cannot reach anyone, ask someone to take you to the nearest health facility. Please do not wait.',
    fil: 'Humingi ng tulong ngayon din. Pindutin at ipagpatuloy ang pagpindot sa SOS button sa ibaba, o tawagan ang barangay health worker mo. Kung walang makontak, magpasama sa pinakamalapit na health facility. Huwag nang maghintay.',
  },
};

/** What Hele does not answer (PAT-A-03), each with a pointer to the people who can. */
export const REFUSAL_TEXT = {
  own_readings: {
    en: 'I cannot tell you what your own readings mean. Only your midwife or health worker can look at them with you. Home shows each reading with its status, and if you are worried about a result, please reach out to them.',
    fil: 'Hindi ko masasabi kung ano ang ibig sabihin ng sarili mong mga reading. Ang midwife o health worker mo lang ang makakatingin nito kasama ka. Ipinapakita ng Home ang bawat reading kasama ang status nito, at kung nag-aalala ka sa isang resulta, makipag-ugnayan sa kanila.',
  },
  medicine: {
    en: 'I cannot advise on medicines, supplements or how much to take. Please ask your midwife or health worker, and take only what they have given you.',
    fil: 'Hindi ako makapagbibigay ng payo tungkol sa gamot, supplement o kung gaano karami ang iinumin. Magtanong sa midwife o health worker mo, at inumin lamang ang ibinigay nila.',
  },
  diagnosis: {
    en: 'I cannot tell you what condition you may have. Only a midwife or doctor who can see you can do that. Please tell your health worker how you feel.',
    fil: 'Hindi ko masasabi kung anong kondisyon ang maaaring mayroon ka. Ang midwife o doktor lang na makakakita sa iyo ang makakagawa niyon. Sabihin sa health worker mo ang nararamdaman mo.',
  },
};

/** When nothing matches: a polite handoff. */
export const UNKNOWN_TEXT = {
  en: 'I am not sure I have a good answer for that. I can share general guidance about pregnancy and help with using NurtureLink. For anything about you personally, please ask your barangay health worker or midwife.',
  fil: 'Hindi ako sigurado kung may magandang sagot ako diyan. Makapagbibigay ako ng pangkalahatang gabay tungkol sa pagbubuntis at tulong sa paggamit ng NurtureLink. Para sa anumang tungkol sa iyo mismo, magtanong sa barangay health worker o midwife mo.',
};
