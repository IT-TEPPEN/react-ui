import { ReactUIError } from "../../lib/errors";

class NoImplementeFunctionError extends ReactUIError {
  constructor() {
    super(
      "Function not implemented.",
      "RUTBL-NIF001",
      "This function is not implemented."
    );
    this.name = "NoImplementeFunctionError";
  }
}

export function NoImplementeFunction() {
  throw new NoImplementeFunctionError();
}
