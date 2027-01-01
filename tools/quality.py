"""Quality checks for public, English-source research translations."""
import re
import unicodedata

LANGUAGES = {'fa': 'Persian (Farsi)', 'ar': 'Arabic', 'zh-Hans': 'Simplified Chinese',
             'hi': 'Hindi', 'es': 'Spanish'}
# Terms that have caused concrete domain errors. First alternative is the preferred rendering.
TERMS = {
    'mediums': ('واسطه‌های ارتباط با ارواح|واسطه‌های روحی|مدیوم', 'الوسطاء الروحانيون|الوسطاء الروحانيين|وسطاء روحاني', '灵媒', 'आत्माओं से संपर्क करने वाले माध्यम|आत्मिक माध्यम', 'médium'),
    'dementia': ('زوال عقل|دمانس', 'الخرف|خرف', '痴呆|失智', 'डिमेंशिया|मनोभ्रंश', 'demencia'),
    'telepathy': ('تله‌پاتی|تله پاتی|دورآگاهی', 'التخاطر|تخاطر', '心灵感应', 'टेलीपैथी|दूरानुभूति', 'telepatía'),
    'ledger': ('دفتر ثبت پژوهش|دفتر پژوهش|دفتر ثبت تحقیقات', 'سجل البحث|سجل الأبحاث|سجل البحوث', '研究记录|研究台账|研究档案', 'शोध का रिकॉर्ड|शोध अभिलेख|शोध रिकॉर्ड', 'registro de investigación|registro de la investigación'),
    'consciousness': ('آگاهی|هوشیاری', 'الوعي|وعي', '意识', 'चेतना', 'conciencia|consciencia'),
}


def glossary(language):
    index = list(LANGUAGES).index(language)
    return {key: variants[index].split('|') for key, variants in TERMS.items()}


def anchors(text, language=None):
    # Permit the same digits in a local script. Keep sign, order, units of
    # percentage, precision, identifiers and URLs. No sorting or rounding.
    normalized = ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in text)
    normalized = normalized.translate(str.maketrans('−٫٪％', '-.%%'))
    normalized = re.sub(r'(?<=\d)\s+(?=%)', '', normalized)
    normalized = re.sub(r'(?<=\d)\s*(?:percent|درصد|في المئة|por ciento|प्रतिशत)(?!\w)', '%',
                        normalized, flags=re.I)
    # A Spanish decimal comma with one or two trailing digits cannot
    # represent a thousands separator. Reject ambiguous changes like 1,000.
    if language == 'es':
        normalized = re.sub(r'(?<=\d),(?=\d{1,2}(?!\d))', '.', normalized)
    return ANCHOR.findall(normalized)


ANCHOR = re.compile(r'(?<![a-z0-9-])[a-z]-[a-z0-9]+(?:-[a-z0-9]+)+|'
                      r'(?<![a-z0-9-])(?:q|c|t|a|s|h|r)-[a-z0-9]+|https?://\S+|'
                      r'[+\-]?\d+(?:[.,]\d+)*%?')
MARKER = re.compile(r'\[\[UQ[A-Z]+\]\]')


def protect(text):
    """Replace numbers, IDs and URLs with unique markers on the second attempt."""
    if MARKER.search(text):
        return text, {}
    mapping = {}

    def marker(match):
        i = len(mapping)
        token = '[[UQ' + chr(65 + i // 26) + chr(65 + i % 26) + ']]'
        mapping[token] = match[0]
        return token

    return ANCHOR.sub(marker, text), mapping


def restore(text, mapping):
    if not mapping:
        return text
    if MARKER.findall(text) != list(mapping):
        return ''
    return MARKER.sub(lambda m: mapping[m[0]], text)



def valid(text, translation, language=None):
    if (not translation.strip() or text.strip() == translation.strip()
            or not len(text) * .12 <= len(translation) <= len(text) * 4
            or anchors(text) != anchors(translation, language)
            or re.search(r'<(?:unk|/?think|\|)|(.{4,80}?)\1{3}', translation)):
        return False
    if not language:
        return True
    scripts = {'fa': '[آ-غف-ی]', 'ar': '[ء-غف-ي]', 'zh-Hans': '[一-鿿]', 'hi': '[ऀ-ॿ]', 'es': '[a-zA-Z]'}
    if not re.search(scripts[language], translation):
        return False
    # A missing negative is particularly dangerous in research summaries.
    # This is a conservative filter, not a guarantee of semantic equivalence.
    negative = {
        'fa': r'بدون|بی[‌ ]|نمی|نیست|نبود|نشد|نکرد|ندار|نداشت|نیافت|هیچ|فاقد|ناتوان|غیر',
        'ar': r'دون|غير|لا |لم |لن |ليس|عدم|ما من|بلا',
        'hi': r'नहीं|बिना|न तो|न कोई|कभी न|न ही|अभाव',
        'zh-Hans': r'无|没有|未|没|不|非|缺乏|否认|并非',
        'es': r'\b(no|sin|nunca|ning[uú]n\w*|nada|tampoco|ni)\b',
    }
    if re.search(r"\b(no|not|never|without|cannot)\b|n['’]t\b", text, re.I):
        if not re.search(negative[language], translation, re.I):
            return False
    for key, variants in glossary(language).items():
        if re.search(r'(?<![\w-])' + key + r'(?![\w-])', text, re.I):
            if not any(v.casefold() in translation.casefold() for v in variants):
                return False
    return True
