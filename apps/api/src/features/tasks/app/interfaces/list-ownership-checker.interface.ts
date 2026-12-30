export interface ListOwnershipChecker {
  isOwnedByUser(listId: string, userId: string): Promise<boolean>;
}
