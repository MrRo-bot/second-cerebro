import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { ObjectId } from "mongodb";

import { Button } from "@/components/ui/button";
import UpdateNote from "@/components/note/UpdateNote";

import { auth } from "@/lib/auth";
import { getCollections } from "@/lib/collections";


const NotePage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;

  // Validating ObjectId
  let noteId: ObjectId;
  try {
    noteId = new ObjectId(id);
  } catch {
    notFound();
  }

  const headerList = await headers();
  const session = await auth.api.getSession({
    headers: headerList,
    query: { disableCookieCache: true },
  });
  
  if (!session?.user?.id || !ObjectId.isValid(session.user.id)) {
     redirect("/login?message=Session%20expired.%20Please%20login%20again&type=error");
  }
  
  // Fetching note (only user's own note)
  const { notes } = await getCollections();
  const note = await notes.findOne({
    _id: noteId,
    userId: new ObjectId(session?.user?.id),
  });

  if (!note) {
    notFound();
  }

  return (
    <div className="py-6 grid place-items-center">
      <div className="w-full min-w-4xl mx-auto px-4 flex flex-col justify-start">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Edit Note</h1>
          <Link href="/dashboard">
            <Button
              variant="outline"
              className="cursor-pointer rounded-lg pt-0.5"
            >
              <span className="mb-0.5">←</span>
              Back to Dashboard
            </Button>
          </Link>
        </div>
        <UpdateNote
          noteId={id}
          noteTitle={note.title}
          noteContent={note.content}
          noteTags={note?.tags}
          noteUpdatedAt={note?.updatedAt?.toISOString()}
        />
      </div>
    </div>
  );
};

export default NotePage;
