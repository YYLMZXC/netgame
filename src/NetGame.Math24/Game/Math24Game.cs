namespace NetGame.Math24.Game;

/// <summary>一局 24 点的状态。</summary>
public enum Math24Status
{
    Ready,
    Playing,
    Won
}

/// <summary>提交一次表达式的判定结果。</summary>
public enum SolveResult
{
    Correct,
    InvalidFormat,
    WrongNumbers,
    Not24,
    NotPlaying
}

/// <summary>
/// 霓虹 24 点规则引擎：发 4 张牌（1~13，保证可解），用 + - * / 与括号凑出 24。
/// 表达式解析与求解全部在纯 C# 里完成，不引用任何浏览器 API。
/// </summary>
public sealed class Math24Game
{
    public const int Target = 24;
    public const int HandSize = 4;
    public const int MinCard = 1;
    public const int MaxCard = 13;

    private static readonly char[] Operators = { '+', '-', '*', '/' };

    private readonly Random _random;
    private int[] _hand = { 1, 1, 1, 1 };

    public Math24Game()
        : this(Environment.TickCount)
    {
    }

    public Math24Game(int seed)
    {
        _random = new Random(seed);
    }

    public Math24Status Status { get; private set; } = Math24Status.Ready;

    public IReadOnlyList<int> Hand => _hand;

    /// <summary>累计解出的局数。</summary>
    public int Solved { get; private set; }

    public int BestSolved { get; private set; }

    public bool IsNewBest { get; private set; }

    /// <summary>当前局提交表达式的次数（含错误提交）。</summary>
    public int Attempts { get; private set; }

    /// <summary>最近一次提交的结果，进行中且未提交时为 null。</summary>
    public SolveResult? LastResult { get; private set; }

    /// <summary>最近一次提示给出的解，未提示时为 null。</summary>
    public string? LastHint { get; private set; }

    public void SetBest(int best) => BestSolved = Math.Max(0, best);

    public void Start()
    {
        Deal();
        Attempts = 0;
        LastResult = null;
        LastHint = null;
        IsNewBest = false;
        Status = Math24Status.Playing;
    }

    private void Deal()
    {
        var hand = new int[HandSize];
        do
        {
            for (int i = 0; i < HandSize; i++)
            {
                hand[i] = _random.Next(MinCard, MaxCard + 1);
            }
        }
        while (FindSolutionExpression(hand) is null);

        _hand = hand;
    }

    /// <summary>提交一个表达式字符串。</summary>
    public SolveResult TrySolve(string expression)
    {
        if (Status != Math24Status.Playing)
        {
            return SolveResult.NotPlaying;
        }

        Attempts++;
        LastHint = null;

        if (!ExpressionParser.TryParse(expression, out List<Token> rpn, out List<int> usedNumbers))
        {
            LastResult = SolveResult.InvalidFormat;
            return SolveResult.InvalidFormat;
        }

        if (!SameMultiset(usedNumbers, _hand))
        {
            LastResult = SolveResult.WrongNumbers;
            return SolveResult.WrongNumbers;
        }

        if (!ExpressionEvaluator.TryEvaluate(rpn, out double value) || Math.Abs(value - Target) > 1e-6)
        {
            LastResult = SolveResult.Not24;
            return SolveResult.Not24;
        }

        Status = Math24Status.Won;
        Solved++;
        if (Solved > BestSolved)
        {
            BestSolved = Solved;
            IsNewBest = true;
        }

        LastResult = SolveResult.Correct;
        return SolveResult.Correct;
    }

    /// <summary>给出当前手牌的一个可行解（字符串），无解返回 null（发牌保证有解）。</summary>
    public string? RevealSolution()
    {
        string? solution = FindSolutionExpression(_hand);
        LastHint = solution;
        return solution;
    }

    /// <summary>判定 4 张牌是否可解（用于测试）。</summary>
    public static bool IsSolvable(int a, int b, int c, int d)
    {
        return FindSolutionExpression(new[] { a, b, c, d }) is not null;
    }

    private static bool SameMultiset(List<int> a, int[] b)
    {
        if (a.Count != b.Length)
        {
            return false;
        }

        var sortedA = new List<int>(a);
        var sortedB = new List<int>(b);
        sortedA.Sort();
        sortedB.Sort();
        for (int i = 0; i < sortedA.Count; i++)
        {
            if (sortedA[i] != sortedB[i])
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>
    /// 枚举 4 张牌的全部排列 × 全部运算符组合 × 5 种结合方式，找到一个等于 24 的表达式。
    /// </summary>
    private static string? FindSolutionExpression(int[] hand)
    {
        for (int i0 = 0; i0 < 4; i0++)
        {
            for (int i1 = 0; i1 < 4; i1++)
            {
                if (i1 == i0)
                {
                    continue;
                }

                for (int i2 = 0; i2 < 4; i2++)
                {
                    if (i2 == i0 || i2 == i1)
                    {
                        continue;
                    }

                    int i3 = 6 - i0 - i1 - i2;
                    double n0 = hand[i0], n1 = hand[i1], n2 = hand[i2], n3 = hand[i3];
                    string s0 = hand[i0].ToString(), s1 = hand[i1].ToString(), s2 = hand[i2].ToString(), s3 = hand[i3].ToString();

                    foreach (char o0 in Operators)
                    {
                        foreach (char o1 in Operators)
                        {
                            foreach (char o2 in Operators)
                            {
                                // ((n0 o0 n1) o1 n2) o2 n3
                                string? expr = TryBuild(
                                    Combine(Combine(Combine(n0, s0, n1, s1, o0), n2, s2, o1), n3, s3, o2));
                                if (expr is not null)
                                {
                                    return expr;
                                }

                                // (n0 o0 (n1 o1 n2)) o2 n3
                                expr = TryBuild(
                                    Combine(Combine(n0, s0, Combine(n1, s1, n2, s2, o1), o1), n3, s3, o2));
                                if (expr is not null)
                                {
                                    return expr;
                                }

                                // (n0 o0 n1) o1 (n2 o2 n3)
                                expr = TryBuild(
                                    Combine(Combine(n0, s0, n1, s1, o0), Combine(n2, s2, n3, s3, o2), o1));
                                if (expr is not null)
                                {
                                    return expr;
                                }

                                // n0 o0 ((n1 o1 n2) o2 n3)
                                expr = TryBuild(
                                    Combine(n0, s0, Combine(Combine(n1, s1, n2, s2, o1), n3, s3, o2), o0));
                                if (expr is not null)
                                {
                                    return expr;
                                }

                                // n0 o0 (n1 o1 (n2 o2 n3))
                                expr = TryBuild(
                                    Combine(n0, s0, Combine(n1, s1, Combine(n2, s2, n3, s3, o2), o1), o0));
                                if (expr is not null)
                                {
                                    return expr;
                                }
                            }
                        }
                    }
                }
            }
        }

        return null;
    }

    private static Node Combine(double leftValue, string leftExpr, double rightValue, string rightExpr, char op)
    {
        double? value = Apply(leftValue, rightValue, op);
        return value is null
            ? Node.Invalid()
            : new Node(value.Value, $"({leftExpr}{op}{rightExpr})");
    }

    private static Node Combine(Node left, double rightValue, string rightExpr, char op)
    {
        if (!left.IsValid)
        {
            return Node.Invalid();
        }

        double? value = Apply(left.Value, rightValue, op);
        return value is null
            ? Node.Invalid()
            : new Node(value.Value, $"({left.Expr}{op}{rightExpr})");
    }

    private static Node Combine(double leftValue, string leftExpr, Node right, char op)
    {
        return Combine(new Node(leftValue, leftExpr), right, op);
    }

    private static Node Combine(Node left, Node right, char op)
    {
        if (!left.IsValid || !right.IsValid)
        {
            return Node.Invalid();
        }

        double? value = Apply(left.Value, right.Value, op);
        return value is null
            ? Node.Invalid()
            : new Node(value.Value, $"({left.Expr}{op}{right.Expr})");
    }

    private static string? TryBuild(Node node)
    {
        if (!node.IsValid)
        {
            return null;
        }

        return Math.Abs(node.Value - Target) <= 1e-6 ? node.Expr : null;
    }

    private static double? Apply(double a, double b, char op)
    {
        switch (op)
        {
            case '+':
                return a + b;
            case '-':
                return a - b;
            case '*':
                return a * b;
            case '/':
                return Math.Abs(b) < 1e-12 ? (double?)null : a / b;
            default:
                return null;
        }
    }

    private readonly struct Node
    {
        public Node(double value, string expr)
        {
            Value = value;
            Expr = expr;
            IsValid = true;
        }

        public double Value { get; }

        public string Expr { get; }

        public bool IsValid { get; }

        public static Node Invalid() => new Node();
    }

    private enum TokenKind
    {
        Number,
        Operator,
        LeftParen,
        RightParen
    }

    private readonly struct Token
    {
        public Token(TokenKind kind)
        {
            Kind = kind;
            Number = 0;
            Op = '\0';
        }

        public Token(double number)
        {
            Kind = TokenKind.Number;
            Number = number;
            Op = '\0';
        }

        public Token(char op)
        {
            Kind = TokenKind.Operator;
            Number = 0;
            Op = op;
        }

        public TokenKind Kind { get; }

        public double Number { get; }

        public char Op { get; }
    }

    private static class ExpressionParser
    {
        public static bool TryParse(string text, out List<Token> rpn, out List<int> usedNumbers)
        {
            rpn = new List<Token>();
            usedNumbers = new List<int>();

            if (string.IsNullOrWhiteSpace(text))
            {
                return false;
            }

            List<Token> tokens;
            if (!TryTokenize(text, out tokens))
            {
                return false;
            }

            var output = new List<Token>();
            var operators = new Stack<char>();

            foreach (Token token in tokens)
            {
                switch (token.Kind)
                {
                    case TokenKind.Number:
                        output.Add(token);
                        usedNumbers.Add((int)Math.Round(token.Number));
                        break;
                    case TokenKind.Operator:
                        while (operators.Count > 0 && operators.Peek() != '(')
                        {
                            char top = operators.Peek();
                            if (Precedence(top) > Precedence(token.Op) ||
                                (Precedence(top) == Precedence(token.Op)))
                            {
                                output.Add(new Token(operators.Pop()));
                            }
                            else
                            {
                                break;
                            }
                        }

                        operators.Push(token.Op);
                        break;
                    case TokenKind.LeftParen:
                        operators.Push('(');
                        break;
                    case TokenKind.RightParen:
                        bool found = false;
                        while (operators.Count > 0)
                        {
                            char top = operators.Pop();
                            if (top == '(')
                            {
                                found = true;
                                break;
                            }

                            output.Add(new Token(top));
                        }

                        if (!found)
                        {
                            return false;
                        }

                        break;
                }
            }

            while (operators.Count > 0)
            {
                char top = operators.Pop();
                if (top == '(' || top == ')')
                {
                    return false;
                }

                output.Add(new Token(top));
            }

            rpn = output;
            return output.Count > 0;
        }

        private static int Precedence(char op)
        {
            return op == '+' || op == '-' ? 1 : 2;
        }

        private static bool TryTokenize(string text, out List<Token> tokens)
        {
            tokens = new List<Token>();
            int i = 0;
            while (i < text.Length)
            {
                char ch = text[i];
                if (char.IsWhiteSpace(ch))
                {
                    i++;
                    continue;
                }

                if (char.IsDigit(ch))
                {
                    int start = i;
                    while (i < text.Length && char.IsDigit(text[i]))
                    {
                        i++;
                    }

                    string num = text.Substring(start, i - start);
                    if (!int.TryParse(num, out int value))
                    {
                        return false;
                    }

                    tokens.Add(new Token(value));
                    continue;
                }

                switch (ch)
                {
                    case '+':
                    case '-':
                    case '*':
                    case '/':
                        tokens.Add(new Token(ch));
                        i++;
                        break;
                    case '(':
                        tokens.Add(new Token(TokenKind.LeftParen));
                        i++;
                        break;
                    case ')':
                        tokens.Add(new Token(TokenKind.RightParen));
                        i++;
                        break;
                    case '\u00d7': // ×
                        tokens.Add(new Token('*'));
                        i++;
                        break;
                    case '\u00f7': // ÷
                        tokens.Add(new Token('/'));
                        i++;
                        break;
                    default:
                        return false;
                }
            }

            return tokens.Count > 0;
        }
    }

    private static class ExpressionEvaluator
    {
        public static bool TryEvaluate(List<Token> rpn, out double value)
        {
            value = 0;
            var stack = new Stack<double>();

            foreach (Token token in rpn)
            {
                if (token.Kind == TokenKind.Number)
                {
                    stack.Push(token.Number);
                    continue;
                }

                if (stack.Count < 2)
                {
                    return false;
                }

                double b = stack.Pop();
                double a = stack.Pop();
                double? result = Apply(a, b, token.Op);
                if (result is null)
                {
                    return false;
                }

                stack.Push(result.Value);
            }

            if (stack.Count != 1)
            {
                return false;
            }

            value = stack.Pop();
            return true;
        }
    }
}
