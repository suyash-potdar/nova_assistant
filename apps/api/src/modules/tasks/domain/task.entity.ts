export interface Task {
  id: string;
  userId: string;
  title: string;
  completed: boolean;
  priority: "low" | "medium" | "high";
  dueDate: Date | null;
  tags: string[];
  category: string;
  createdAt: Date;
  updatedAt: Date;
}
