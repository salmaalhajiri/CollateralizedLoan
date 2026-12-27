// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// Collateralized Loan Contract
contract CollateralizedLoan {
    // Define the structure of a loan
    struct Loan {
        address borrower;
        // Hint: Add a field for the lender's address
        address lender;
        uint collateralAmount;
        // Hint: Add fields for loan amount, interest rate, due date, isFunded, isRepaid
        uint loanAmount;
        uint interestRate;
        uint dueDate;
        bool isFunded;
        bool isRepaid;
    }

    // Create a mapping to manage the loans
    mapping(uint => Loan) public loans;
    uint public nextLoanId;
    mapping(uint => bool) public collateralClaimed;

    // Hint: Define events for loan requested, funded, repaid, and collateral claimed
    event LoanRequested(uint indexed loanId, address borrower, uint collateralAmount, uint loanAmount);
    event LoanFunded(uint indexed loanId, address lender, uint loanAmount);
    event LoanRepaid(uint indexed loanId, address borrower, uint repaymentAmount);
    event CollateralClaimed(uint indexed loanId, address lender, uint collateralAmount);

    // Custom Modifiers
    // Hint: Write a modifier to check if a loan exists
    modifier loanExists(uint _loanId) {
        require(loans[_loanId].borrower != address(0), "Loan does not exist");
        _;
    }

    // Hint: Write a modifier to ensure a loan is not already funded
    modifier notFunded(uint _loanId) {
        require(!loans[_loanId].isFunded, "Loan already funded");
        _;
    }

    // Function to deposit collateral and request a loan
    function depositCollateralAndRequestLoan(uint _interestRate, uint _duration) external payable {
        // Hint: Check if the collateral is more than 0
        require(msg.value > 0, "Collateral must be greater than zero");
        require(_duration > 0, "Duration must be greater than zero");

        // Hint: Calculate the loan amount based on the collateralized amount
        uint loanAmount = msg.value;

        // Hint: Increment nextLoanId and create a new loan in the loans mapping
        uint loanId = nextLoanId++;

        loans[loanId] = Loan({
            borrower: msg.sender,
            lender: address(0),
            collateralAmount: msg.value,
            loanAmount: loanAmount,
            interestRate: _interestRate,
            dueDate: block.timestamp + _duration,
            isFunded: false,
            isRepaid: false
        });

        // Hint: Emit an event for loan request
        emit LoanRequested(loanId, msg.sender, msg.value, loanAmount);
    }

    // Function to fund a loan
    // Hint: Write the fundLoan function with necessary checks and logic
    function fundLoan(uint _loanId) external payable loanExists(_loanId) notFunded(_loanId) {
        Loan storage loan = loans[_loanId];

        require(block.timestamp < loan.dueDate, "Loan has expired");
        require(msg.value == loan.loanAmount, "Incorrect funding amount");

        loan.lender = msg.sender;
        loan.isFunded = true;

        (bool success, ) = payable(loan.borrower).call{value: msg.value}("");
        require(success, "Loan transfer failed");

        emit LoanFunded(_loanId, msg.sender, msg.value);
    }

    // Function to repay a loan
    // Hint: Write the repayLoan function with necessary checks and logic
    function repayLoan(uint _loanId) external payable loanExists(_loanId) {
        Loan storage loan = loans[_loanId];

        require(msg.sender == loan.borrower, "Only borrower can repay");
        require(loan.isFunded, "Loan is not funded");
        require(!loan.isRepaid, "Loan already repaid");
        require(block.timestamp <= loan.dueDate, "Repayment period has ended");

        uint repaymentAmount = loan.loanAmount +
            (loan.loanAmount * loan.interestRate / 100);

        require(msg.value == repaymentAmount, "Incorrect repayment amount");

        loan.isRepaid = true;

        (bool paid, ) = payable(loan.lender).call{value: repaymentAmount}("");
        require(paid, "Repayment transfer failed");

        (bool returned, ) = payable(loan.borrower).call{value: loan.collateralAmount}("");
        require(returned, "Collateral return failed");

        emit LoanRepaid(_loanId, msg.sender, repaymentAmount);
    }

    // Function to claim collateral on default
    // Hint: Write the claimCollateral function with necessary checks and logic
    function claimCollateral(uint _loanId) external loanExists(_loanId) {
        Loan storage loan = loans[_loanId];

        require(loan.isFunded, "Loan is not funded");
        require(msg.sender == loan.lender, "Only lender can claim collateral");
        require(!loan.isRepaid, "Loan already repaid");
        require(!collateralClaimed[_loanId], "Collateral already claimed");
        require(block.timestamp > loan.dueDate, "Loan is not overdue");

        collateralClaimed[_loanId] = true;

        (bool success, ) = payable(loan.lender).call{value: loan.collateralAmount}("");
        require(success, "Collateral transfer failed");

        emit CollateralClaimed(_loanId, msg.sender, loan.collateralAmount);
    }
}