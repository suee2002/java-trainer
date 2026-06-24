package examen;

public class BinarySearchTree {
	private Node root;
	public BinarySearchTree() {
		root = null;
	}
	public void insert(Integer v) {
		if (v == null)
			return;
		root = recursiveInsert(root, v);
	}
	private Node recursiveInsert(Node node, int v) {
		if (node == null)
			node = new Node(v);
		else if (v < node.value)
			node.left = recursiveInsert(node.left, v);
		else if (v > node.value)
			node.right = recursiveInsert(node.left, v);
		return node;
	}
	public int countInternalNodes() {
		return countInternalNodes(root);
	}
	private int countInternalNodes(Node node) {
		if (node == null)
			return 0;
		int leftCount = countInternalNodes(node.left);
		int rightCount = countInternalNodes(node.right);
		int currentCount = 0;
		if (node.left != null || node.right != null)
			currentCount = 1;
		return currentCount + leftCount + rightCount;
	}
    public int sumAtDepth(int depth) {
        if (depth < 0)
            return 0;
        return sumAtDepth(root, depth);
    }
    private int sumAtDepth(Node node, int depth) {
        if (node == null)
            return 0;
        if (depth == 0)
            return node.value;
        return sumAtDepth(node.left, depth - 1)
                + sumAtDepth(node.right, depth - 1);
    }
}
