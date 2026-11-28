import { QUESTS, SELFIE } from "@/content/event";
import type { Submission } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function EventHome({ submissions }: { submissions: Submission[] }) {
  const shared = submissions.filter((item) => !item.hidden && item.questId !== SELFIE.id);
  const people = new Set(shared.map((item) => item.guestId)).size;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 py-6 pl-5 pr-16">
        <div>
          <p className="text-sm tracking-[0.16em] text-primary uppercase">30 November 2025</p>
          <h1 className="font-heading text-4xl font-medium tracking-tight">Aavarté</h1>
          <p className="font-heading text-lg leading-snug">Today we choose each other forever</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Dheeraj and Sandra</CardTitle>
            <CardDescription>
              Take a few photos. They can show on the screen, and in the gallery.
            </CardDescription>
          </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-muted px-3 py-3">
            <p className="text-2xl font-medium">{shared.length}</p>
            <p className="text-sm text-muted-foreground">Photos shared</p>
          </div>
          <div className="rounded-lg bg-muted px-3 py-3">
            <p className="text-2xl font-medium">{people}</p>
            <p className="text-sm text-muted-foreground">{people === 1 ? "Person" : "People"}</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Prompts</CardTitle>
          <CardDescription>Take them in any order.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-3">
            {QUESTS.map((quest, index) => (
              <li key={quest.id} className="flex gap-3 text-sm">
                <span className="w-5 shrink-0 text-muted-foreground">{index + 1}</span>
                <span>{quest.prompt}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
