"""The offline review kit reads exactly the same numbered letters as HQ."""
import json
from catalog import SOURCE
ADDITIONAL_MAIL = {int(key): tuple(value) for key, value in
                   json.loads((SOURCE / "letters.json").read_text(encoding="utf8")).items()}
