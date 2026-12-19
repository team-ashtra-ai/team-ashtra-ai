"""Separate origin policy for the signed-in application."""
from pathlib import Path

def campus_headers(out):
    headers=out/'_headers'
    headers.write_text(headers.read_text().rstrip()+'''
/campus/*
  ! Content-Security-Policy
  ! Cache-Control
  Cache-Control: private, no-store
  Content-Security-Policy: default-src 'self'; base-uri 'none'; form-action 'none'; connect-src https://girhytnjqizlklfpynkk.supabase.co/auth/v1/ https://girhytnjqizlklfpynkk.supabase.co/rest/v1/rpc/ashtra_campus https://girhytnjqizlklfpynkk.supabase.co/rest/v1/rpc/ashtra_billing https://girhytnjqizlklfpynkk.supabase.co/functions/v1/ashtra-stripe-test; frame-ancestors 'none'; object-src 'none'
''')
