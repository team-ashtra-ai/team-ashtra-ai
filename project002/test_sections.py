"""Exercise translation handoff in memory without publishing a translation."""
import localized_sections as sections
from copy import deepcopy
from unittest.mock import patch

with patch.object(sections,'TRANSLATED',{}), patch.object(sections,'SOURCE',deepcopy(sections.SOURCE)):
    rows=list(sections.pending())
    assert len(rows)==len(sections.SOURCE)
    for row in rows:
        key=row['id']
        entry=sections.SOURCE[key]
        number=entry['brief']
        assert key in sections.render(number,False)
        assert key not in sections.render(number,True)
        version=deepcopy(row)
        version['content']['heading']='<test>'
        sections.TRANSLATED[key]=version
        assert '&lt;test&gt;' in sections.render(number,True)
        assert key not in {v['id'] for v in sections.pending()}
        entry['heading']+=' revised'
        assert key in {v['id'] for v in sections.pending()}
        assert '&lt;test&gt;' in sections.render(number,True)
print('New, translated and revised sections passed')
