// Importing necessary modules and functions from Hardhat and Chai for testing
const {
  loadFixture,
} = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { expect } = require("chai");
const { ethers } = require("hardhat");

// Describing a test suite for the CollateralizedLoan contract
describe("CollateralizedLoan", function () {
  // A fixture to deploy the contract before each test. This helps in reducing code repetition.
  async function deployCollateralizedLoanFixture() {
    // Deploying the CollateralizedLoan contract and returning necessary variables
    // TODO: Complete the deployment setup
    //return {};
  //}
  const [owner, borrower, lender] = await ethers.getSigners();

  const CollateralizedLoan = await ethers.getContractFactory("CollateralizedLoan");

  const collateralizedLoan = await CollateralizedLoan.deploy();
  await collateralizedLoan.waitForDeployment();

  return { collateralizedLoan, owner, borrower, lender };
 }

  // Test suite for the loan request functionality
  describe("Loan Request", function () {
    it("Should let a borrower deposit collateral and request a loan", async function () {
      // Loading the fixture
      // TODO: Set up test for depositing collateral and requesting a loan
      // HINT: Use .connect() to simulate actions from different accounts
      const { collateralizedLoan, borrower } =
        await loadFixture(deployCollateralizedLoanFixture);

      const collateral = ethers.parseEther("1");
      const interestRate = 5;
      const duration = 3600;

      await expect(
        collateralizedLoan.connect(borrower)
          .depositCollateralAndRequestLoan(
            interestRate,
            duration,
            { value: collateral }
          )
      ).to.emit(collateralizedLoan, "LoanRequested")
        .withArgs(0, borrower.address, collateral, collateral);

      const loan = await collateralizedLoan.loans(0);

      expect(loan.borrower).to.equal(borrower.address);
      expect(loan.collateralAmount).to.equal(collateral);
      expect(loan.loanAmount).to.equal(collateral);
      expect(loan.isFunded).to.equal(false);
  });
 });

  // Test suite for funding a loan
  describe("Funding a Loan", function () {
    it("Allows a lender to fund a requested loan", async function () {
      // Loading the fixture
      // TODO: Set up test for a lender funding a loan
      // HINT: You'll need to check for an event emission to verify the action
      const { collateralizedLoan, borrower, lender } =
        await loadFixture(deployCollateralizedLoanFixture);

      const collateral = ethers.parseEther("1");

      await collateralizedLoan.connect(borrower)
        .depositCollateralAndRequestLoan(5, 3600, {
          value: collateral
        });

      await expect(
        collateralizedLoan.connect(lender)
          .fundLoan(0, { value: collateral })
      ).to.emit(collateralizedLoan, "LoanFunded")
        .withArgs(0, lender.address, collateral);

      const loan = await collateralizedLoan.loans(0);

      expect(loan.lender).to.equal(lender.address);
      expect(loan.isFunded).to.equal(true);
    });
 });

  // Test suite for repaying a loan
  describe("Repaying a Loan", function () {
    it("Enables the borrower to repay the loan fully", async function () {
      // Loading the fixture
      // TODO: Set up test for a borrower repaying the loan
      // HINT: Consider including the calculation of the repayment amount

      const { collateralizedLoan, borrower, lender } =
        await loadFixture(deployCollateralizedLoanFixture);

      const collateral = ethers.parseEther("1");
      const interestRate = 5n;

      await collateralizedLoan.connect(borrower)
        .depositCollateralAndRequestLoan(interestRate, 3600, {
          value: collateral
        });

        await collateralizedLoan.connect(lender)
        .fundLoan(0, { value: collateral });

      const repaymentAmount =
        collateral + (collateral * interestRate / 100n);

      await expect(
        collateralizedLoan.connect(borrower)
          .repayLoan(0, { value: repaymentAmount })
      ).to.emit(collateralizedLoan, "LoanRepaid")
        .withArgs(0, borrower.address, repaymentAmount);

      const loan = await collateralizedLoan.loans(0);

      expect(loan.isRepaid).to.equal(true);

      expect(await ethers.provider.getBalance(
        await collateralizedLoan.getAddress()
      )).to.equal(0n);
    });
  });

  // Test suite for claiming collateral
  describe("Claiming Collateral", function () {
    it("Permits the lender to claim collateral if the loan isn't repaid on time", async function () {
      // Loading the fixture
      // TODO: Set up test for claiming collateral
      // HINT: Simulate the passage of time if necessary
      const { collateralizedLoan, borrower, lender } =
        await loadFixture(deployCollateralizedLoanFixture);

      const collateral = ethers.parseEther("1");

      await collateralizedLoan.connect(borrower)
        .depositCollateralAndRequestLoan(5, 3600, {
          value: collateral
    });
    await collateralizedLoan.connect(lender)
        .fundLoan(0, { value: collateral });

      await expect(
        collateralizedLoan.connect(lender).claimCollateral(0)
      ).to.be.revertedWith("Loan is not overdue");

      await ethers.provider.send("evm_increaseTime", [3601]);
      await ethers.provider.send("evm_mine", []);

      await expect(
        collateralizedLoan.connect(lender).claimCollateral(0)
      ).to.emit(collateralizedLoan, "CollateralClaimed")
        .withArgs(0, lender.address, collateral);

      expect(await collateralizedLoan.collateralClaimed(0))
        .to.equal(true);

      await expect(
        collateralizedLoan.connect(lender).claimCollateral(0)
      ).to.be.revertedWith("Collateral already claimed");
    });
  });
});
