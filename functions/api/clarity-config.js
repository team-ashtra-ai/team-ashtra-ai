// Clarity project IDs are public identifiers, but keep configuration out of
// committed HTML and provide it through the Pages environment.
export function onRequestGet({env}) {
  const projectId = typeof env.CLARITY_PROJECT_ID === 'string' ? env.CLARITY_PROJECT_ID.trim() : '';
  if (!/^[a-z0-9]{8,32}$/i.test(projectId)) {
    return Response.json({enabled: false}, {
      headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'},
    });
  }
  return Response.json({enabled: true, projectId}, {
    headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'},
  });
}
