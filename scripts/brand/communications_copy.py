"""The offline review kit reads exactly the same numbered letters as HQ."""
import json
from pathlib import Path
SOURCE = Path(__file__).resolve().parents[2] / "supabase/functions/send-approved-email"
ADDITIONAL_MAIL = {int(key): tuple(value) for key, value in
                   json.loads((SOURCE / "letters.json").read_text(encoding="utf8")).items()}
