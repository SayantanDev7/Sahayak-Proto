import re
import os

file_path = 'c:/Users/User/OneDrive/Desktop/Hacktonix/sahayak/src/data/centralSchemes.js'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Add education category to scholarships
content = re.sub(r'("title": ".*?(Scholarship|YASASVI|USP).*?",)', r'\1\n    "category": "education",', content)

# Add social category to others (fallback for now)
def add_fallback(match):
    obj = match.group(0)
    if '"category"' not in obj:
        return obj.replace('"reqs"', '"category": "social",\n    "reqs"')
    return obj

content = re.compile(r'\{[^{}]*?\}', re.DOTALL).sub(add_fallback, content)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Categorization complete.")
