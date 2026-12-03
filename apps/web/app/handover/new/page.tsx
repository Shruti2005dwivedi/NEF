import { Suspense } from "react";
import { Loading } from "../../../components/states";
import { NewNote } from "../../../components/new-note";

export default function NewHandover() {
  return (
    <Suspense fallback={<Loading />}>
      <NewNote />
    </Suspense>
  );
}
