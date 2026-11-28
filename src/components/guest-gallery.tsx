import { SELFIE } from "@/content/event";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Submission } from "@/lib/types";

export function GuestGallery({ submissions }: { submissions: Submission[] }) {
  const selfies = new Map(
    submissions.filter((item) => item.questId === SELFIE.id).map((item) => [item.guestId, item.url]),
  );
  const posts = submissions
    .filter((item) => !item.hidden && item.questId !== SELFIE.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="mx-auto flex w-full max-w-md flex-col">
      <div className="py-6 pl-5 pr-16">
        <p className="text-sm tracking-[0.16em] text-primary uppercase">Aavarté</p>
        <h1 className="font-heading text-2xl font-medium tracking-tight">Gallery</h1>
      </div>
      {posts.length === 0 ? (
        <p className="px-5 text-sm text-muted-foreground">No photos yet. They show up here as people take them.</p>
      ) : (
        <ul className="flex flex-col">
          {posts.map((post) => {
            const selfie = selfies.get(post.guestId);
            return (
              <li key={post.id} className="border-t">
                <div className="flex items-center gap-3 px-4 py-3">
                  <Avatar>
                    {selfie ? <AvatarImage src={selfie} alt="" /> : null}
                    <AvatarFallback>{post.guestName.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <p className="text-sm font-medium">{post.guestName}</p>
                </div>
                {post.kind === "video" ? (
                  <video className="aspect-square w-full bg-muted object-cover" src={post.url} controls playsInline />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="aspect-square w-full bg-muted object-cover" src={post.url} alt="" />
                )}
                {post.prompt ? <p className="px-4 py-3 text-sm">{post.prompt}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
