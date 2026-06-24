package examen;
public class TaskPriorityList {
    private class Node {
        String id;
        String description;
        int priority;
        Node next;
        public Node(String id, String description, int priority) {
            this.id = id;
            this.description = description;
            this.priority = priority;
            this.next = null;
        }
    }
    private Node head;
    private int size;
    public TaskPriorityList() {
        head = null;
        size = 0;
    }
    public boolean addTask(String id, String description, int priority) {
        if (!isValidId(id) || !isValidDescription(description)) {
            return false;
        }
        if (priority < 1 || priority > 5) {
            return false;
        }
        if (existsId(id)) {
            return false;
        }
        Node newNode = new Node(id, description, priority);
        if (head == null) {
            head = newNode;
            size++;
            return true;
        }
        if (priority > head.priority) {
            newNode.next = head;
            head = newNode;
            size++;
            return true;
        }
        Node prev = null;
        Node curr = head;
        while (curr != null && curr.priority >= priority) {
            prev = curr;
            curr = curr.next;
        }
        prev.next = newNode;
        newNode.next = curr;
        size++;
        return true;
    }
    public boolean removeTask(String id) {
        if (!isValidId(id)) {
            return false;
        }
        if (head == null) {
            return false;
        }
        if (head.id.equals(id)) {
            head = head.next;
            size--;
            return true;
        }
        Node prev = head;
        Node curr = head.next;
        while (curr != null) {
            if (curr.id.equals(id)) {
                prev.next = curr.next;
                size--;
                return true;
            }
            prev = curr;
            curr = curr.next;
        }
        return false;
    }
    public String peekNext() {
        if (head == null) {
            return null;
        }
        return head.id;
    }
    public int countPriorityAtLeast(int minPriority) {
        int count = 0;
        Node curr = head;
        while (curr != null) {
            if (curr.priority >= minPriority) {
                count++;
            }
            curr = curr.next;
        }
        return count;
    }
    public Double averagePriority() {
        if (size == 0) {
            return null;
        }
        int sum = 0;
        Node curr = head;
        while (curr != null) {
            sum += curr.priority;
            curr = curr.next;
        }
        return sum / (double) size;
    }
    @Override
    public String toString() {
        if (head == null) {
            return "empty tasks";
        }
        StringBuilder sb = new StringBuilder();
        Node curr = head;
        while (curr != null) {
            sb.append("P")
              .append(curr.priority)
              .append("[")
              .append(curr.id)
              .append("]:")
              .append(curr.description);
            if (curr.next != null) {
                sb.append(" -> ");
            }
            curr = curr.next;
        }
        return sb.toString();
    }
    private boolean isValidId(String id) {
        return id != null && !id.trim().isEmpty();
    }
    private boolean isValidDescription(String description) {
        return description != null && !description.trim().isEmpty();
    }
    private boolean existsId(String id) {
        Node curr = head;
        while (curr != null) {
            if (curr.id.equals(id)) {
                return true;
            }
            curr = curr.next;
        }
        return false;
    }
}