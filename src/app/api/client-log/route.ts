
export const POST=async(req: Request)=> {
  const body = await req.json().catch(() => ({}));
  console.error("CLIENT_ERROR:", JSON.stringify(body).slice(0, 4000));
  return new Response(null, { status: 204 });
}