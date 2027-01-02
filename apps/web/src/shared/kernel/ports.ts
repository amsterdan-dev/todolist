export interface Clock {
  readonly now: () => Date;
}

export interface IdGenerator {
  readonly nextUuid: () => string;
}
