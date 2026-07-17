export interface Memory {
  id: string;
  userId: string;
  type: "episodic" | "preference" | "semantic";
  content: string;
  status: "proposed" | "active";
  importance: number;
  createdAt: Date;
  updatedAt: Date;
}
