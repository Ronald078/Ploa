"""Find one contact row (all columns) by phone number, for the per-lead site demo."""
import json
import posixpath
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

from contact_rows import NS, sheet_rows


def find_row(file, phone):
    target = re.sub(r'\D', '', phone)[-9:]
    if len(target) < 8:
        return None
    with zipfile.ZipFile(file) as archive:
        strings = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            with archive.open('xl/sharedStrings.xml') as stream:
                for _, element in ET.iterparse(stream, events=('end',)):
                    if element.tag == NS + 'si':
                        strings.append(''.join(element.itertext()))
                        element.clear()
        workbook = ET.fromstring(archive.read('xl/workbook.xml'))
        first = workbook.find(NS + 'sheets/' + NS + 'sheet')
        rid = first.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
        relationships = ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))
        target_sheet = next(item.get('Target') for item in relationships if item.get('Id') == rid)
        sheet = target_sheet.lstrip('/') if target_sheet.startswith('/') else posixpath.normpath('xl/' + target_sheet)
        rows = sheet_rows(archive, sheet, strings, [0])
        header, _ = next(rows, ({}, {}))
        columns = {column: value.strip() for column, value in header.items()}
        for values, _ in rows:
            row = {name: values.get(column, '') for column, name in columns.items()}
            phone_cell = row.get('Telefone') or row.get('numero') or ''
            for candidate in re.split(r'[;,/|]', phone_cell):
                digits = re.sub(r'\D', '', candidate)
                if len(digits) >= 8 and digits.endswith(target):
                    rows.close()
                    return row
    return None


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        json.dump(find_row(sys.argv[1], sys.argv[2]), sys.stdout, ensure_ascii=False)
    except Exception:
        sys.stderr.write('Contact row unavailable\n')
        sys.exit(1)
