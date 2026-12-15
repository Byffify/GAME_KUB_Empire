const { expect } = require("chai");
const { ethers } = require("hardhat");
const time = { increase: async (sec) => { await ethers.provider.send("evm_increaseTime", [sec]); await ethers.provider.send("evm_mine", []); } };

const E = (n) => ethers.parseEther(String(n));
const Z = ethers.ZeroAddress, CH = ethers.id("chronicle"), NONE = [255, 255, 255, 255];
const hash = (seed) => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["bytes32"], [seed]));
const ALL = 0b1111;

describe("Empires v2", () => {
  let crown, emp, admin, relayer, a, b, c, d, other, treasury;
  let n = 0;
  const seedOf = () => ethers.id("seed" + n);
  const newId = () => ethers.id("match" + ++n);
  const start = async (players, humans, id = newId()) => {
    await emp.connect(relayer).startMatch(id, players, humans ?? players.filter((p) => p !== Z).length, hash(seedOf()));
    return id;
  };
  const settle = (id, vp, winner, o = {}) =>
    emp.connect(relayer).settleMatch(id, vp, winner, o.holders ?? NONE, seedOf(), CH, o.rounds ?? 10, o.mask ?? ALL);

  beforeEach(async () => {
    [admin, relayer, a, b, c, d, other, treasury] = await ethers.getSigners();
    crown = await (await ethers.getContractFactory("Crown")).deploy();
    emp = await (await ethers.getContractFactory("Empires")).deploy(crown.target, relayer.address);
    await crown.setGame(emp.target);
  });

  it("claimStarter gives 100 CROWN + flag once", async () => {
    await emp.connect(a).claimStarter(3);
    expect(await crown.balanceOf(a.address)).to.equal(E(100));
    expect(await emp.ownerOf(1)).to.equal(a.address);
    await expect(emp.connect(a).claimStarter(1)).to.be.revertedWith("claimed");
  });

  it("only relayer can start/record/settle", async () => {
    await expect(emp.connect(a).startMatch(newId(), [a.address, b.address, Z, Z], 2, ethers.id("x"))).to.be.revertedWith("relayer");
    const id = await start([a.address, b.address, Z, Z]);
    await expect(emp.connect(a).recordEvent(id, 1, 0, 0, 1, 2, 1)).to.be.revertedWith("relayer");
    await expect(emp.connect(a).settleMatch(id, [1, 1, 1, 1], 0, NONE, seedOf(), CH, 10, ALL)).to.be.revertedWith("relayer");
  });

  describe("startMatch rules", () => {
    it("rejects duplicate match id, duplicate wallet, bad humans", async () => {
      const id = await start([a.address, b.address, Z, Z]);
      await expect(emp.connect(relayer).startMatch(id, [c.address, d.address, Z, Z], 2, hash(seedOf()))).to.be.revertedWith("exists");
      await expect(emp.connect(relayer).startMatch(newId(), [a.address, a.address, Z, Z], 2, ethers.id("s"))).to.be.revertedWith("dup wallet");
      await expect(emp.connect(relayer).startMatch(newId(), [a.address, b.address, Z, Z], 1, ethers.id("s"))).to.be.revertedWith("humans");
      await expect(emp.connect(relayer).startMatch(newId(), [a.address, Z, Z, Z], 5, ethers.id("s"))).to.be.revertedWith("humans");
    });
  });

  describe("payout: 20 + 10/VP + 30 winner", () => {
    it("pays 130 / 70 / 40, skips bots and wallet-less seats, updates stats, only once", async () => {
      const id = await start([a.address, b.address, Z, d.address], 3); // seat 2 is a bot, so humans stays 3
      await settle(id, [8, 5, 7, 2], 0);
      expect(await crown.balanceOf(a.address)).to.equal(E(130));
      expect(await crown.balanceOf(b.address)).to.equal(E(70));
      expect(await crown.balanceOf(d.address)).to.equal(E(40));
      expect(await crown.totalSupply()).to.equal(E(240));
      expect(await emp.wins(a.address)).to.equal(1);
      expect(await emp.earned(a.address)).to.equal(E(130));
      await expect(settle(id, [1, 1, 1, 1], 0)).to.be.revertedWith("bad");
    });

    it("does not pay players who left early (and the bot that replaced them)", async () => {
      const id = await start([a.address, b.address, c.address, Z], 3);
      await settle(id, [8, 5, 3, 0], 0, { mask: 0b0011 }); // seat 2 left
      expect(await crown.balanceOf(a.address)).to.equal(E(130));
      expect(await crown.balanceOf(b.address)).to.equal(E(70));
      expect(await crown.balanceOf(c.address)).to.equal(0);
    });

    it("pays nothing when fewer than 2 real humans played", async () => {
      const id = await start([a.address, Z, Z, Z], 1);
      await settle(id, [8, 0, 0, 0], 0);
      expect(await crown.balanceOf(a.address)).to.equal(0);
    });

    it("counts a wallet-less human as a real player for the 2-human rule", async () => {
      const id = await start([a.address, Z, Z, Z], 2);
      await settle(id, [4, 0, 0, 0], 0);
      expect(await crown.balanceOf(a.address)).to.equal(E(90));
    });

    it("caps match income at 300 CROWN per wallet per UTC day, resets next day", async () => {
      const play = async (vp) => settle(await start([a.address, b.address, Z, Z]), [vp, 0, 0, 0], 0);
      await play(20);                                  // 20+200+30 = 250
      expect(await crown.balanceOf(a.address)).to.equal(E(250));
      await play(20);                                  // wants 250, only 50 left
      expect(await crown.balanceOf(a.address)).to.equal(E(300));
      await play(20);                                  // capped to 0
      expect(await crown.balanceOf(a.address)).to.equal(E(300));
      expect(await emp.wins(a.address)).to.equal(3);   // win still counts
      await time.increase(24 * 3600);
      await play(1);                                   // 60
      expect(await crown.balanceOf(a.address)).to.equal(E(360));
      expect(await emp.earned(a.address)).to.equal(E(360));
    });

    it("emits vp and rounds on chain", async () => {
      const id = await start([a.address, b.address, Z, Z]);
      await expect(settle(id, [8, 5, 0, 0], 0, { rounds: 10 })).to.emit(emp, "MatchSettled");
      const [ev] = await emp.queryFilter(emp.filters.MatchSettled(id));
      expect(ev.args.rounds).to.equal(10);
      expect(ev.args.vp.map(Number)).to.deep.equal([8, 5, 0, 0]);
    });

    it("settle reverts with wrong seed", async () => {
      const id = await start([a.address, b.address, Z, Z]);
      await expect(emp.connect(relayer).settleMatch(id, [1, 1, 1, 1], 0, NONE, ethers.id("nope"), CH, 10, ALL)).to.be.revertedWith("bad");
    });
  });

  describe("live events and trophies", () => {
    let id;
    beforeEach(async () => { id = await start([a.address, b.address, Z, d.address], 3); });

    it("recordEvent emits, dedupes seq, rejects bad player/unique", async () => {
      await expect(emp.connect(relayer).recordEvent(id, 1, 0, 0, 5, 7, 2)).to.emit(emp, "LiveEvent");
      await expect(emp.connect(relayer).recordEvent(id, 1, 0, 0, 5, 7, 2)).to.be.revertedWith("bad event");
      await expect(emp.connect(relayer).recordEvent(id, 2, 0, 4, 5, 7, 2)).to.be.revertedWith("bad event");
      await expect(emp.connect(relayer).recordEvent(id, 3, 1, 0, 4, 0, 2)).to.be.revertedWith("bad unique");
    });

    it("unique build mints one trophy per unique; bot seat gets none", async () => {
      await emp.connect(relayer).recordEvent(id, 1, 1, 0, 2, 0, 3);
      await emp.connect(relayer).recordEvent(id, 2, 1, 1, 2, 0, 4);
      expect(await emp.balanceOf(a.address)).to.equal(1);
      expect(await emp.balanceOf(b.address)).to.equal(0);
      await emp.connect(relayer).recordEvent(id, 3, 1, 2, 0, 0, 4);
      expect(await emp.nextId()).to.equal(1);
    });

    it("settle mints trophies for holders but not ones already minted live", async () => {
      await emp.connect(relayer).recordEvent(id, 1, 1, 0, 0, 0, 3);
      await settle(id, [1, 1, 1, 1], 0, { holders: [0, 1, 255, 2] });
      expect(await emp.balanceOf(a.address)).to.equal(1);
      expect(await emp.balanceOf(b.address)).to.equal(1);
      expect(await emp.balanceOf(d.address)).to.equal(0);
    });

    it("no events after settle", async () => {
      await settle(id, [1, 1, 1, 1], 0);
      await expect(emp.connect(relayer).recordEvent(id, 9, 0, 0, 1, 1, 1)).to.be.revertedWith("bad event");
    });
  });

  it("flags, skins and trophies are bound to the wallet", async () => {
    await emp.connect(a).claimStarter(1);
    await expect(emp.connect(a).transferFrom(a.address, other.address, 1)).to.be.revertedWith("soulbound");
    const id = await start([a.address, b.address, Z, Z]);
    await emp.connect(relayer).recordEvent(id, 1, 1, 0, 0, 0, 3);
    await expect(emp.connect(a).transferFrom(a.address, other.address, 2)).to.be.revertedWith("soulbound");
  });

  describe("shop", () => {
    beforeEach(async () => {
      await emp.setSkinPrice(7, E(50), 0);
      await emp.setSkinKub(7, ethers.parseEther("0.01"));
    });

    it("buySkin burns CROWN at fixed price, blocks buying the same skin twice", async () => {
      await emp.connect(a).claimStarter(1);
      await emp.connect(a).buySkin(7);
      expect(await crown.balanceOf(a.address)).to.equal(E(50));
      expect(await crown.totalSupply()).to.equal(E(50));
      expect(await emp.owned(a.address, 7)).to.equal(true);
      await expect(emp.connect(a).buySkin(7)).to.be.revertedWith("owned");
      await expect(emp.connect(a).buySkin(8)).to.be.revertedWith("no skin");
    });

    it("buySkin without enough CROWN reverts and does not mark the skin owned", async () => {
      await expect(emp.connect(a).buySkin(7)).to.be.reverted;
      expect(await emp.owned(a.address, 7)).to.equal(false);
    });

    it("buySkinKUB takes exact KUB straight to treasury and mints the same skin", async () => {
      expect(await emp.treasury()).to.equal(admin.address);
      const before = await ethers.provider.getBalance(admin.address);
      await emp.connect(a).buySkinKUB(7, { value: ethers.parseEther("0.01") });
      expect((await ethers.provider.getBalance(admin.address)) - before).to.equal(ethers.parseEther("0.01"));
      expect(await ethers.provider.getBalance(emp.target)).to.equal(0);
      const it = await emp.items(1);
      expect(it.kind).to.equal(1); expect(it.variant).to.equal(7);
      await expect(emp.connect(a).buySkinKUB(7, { value: ethers.parseEther("0.01") })).to.be.revertedWith("owned");
      await expect(emp.connect(b).buySkinKUB(7, { value: ethers.parseEther("0.02") })).to.be.revertedWith("wrong amount");
      await expect(emp.connect(b).buySkinKUB(9, { value: 1 })).to.be.revertedWith("no kub price");
    });

    it("CROWN and KUB give the same item, and the same wallet cannot own it twice via either", async () => {
      await emp.connect(a).claimStarter(1);
      await emp.connect(a).buySkin(7);
      await expect(emp.connect(a).buySkinKUB(7, { value: ethers.parseEther("0.01") })).to.be.revertedWith("owned");
    });

    it("buySkinUSDT reverts until usdt set; works after; also blocks repeats", async () => {
      await emp.setSkinPrice(1, 0, 500000);
      await expect(emp.connect(a).buySkinUSDT(1)).to.be.revertedWith("no usdt");
      const u = await (await ethers.getContractFactory("Crown")).deploy();
      await u.setGame(admin.address); await u.mint(a.address, 1000000);
      await emp.setUsdt(u.target);
      await u.connect(a).approve(emp.target, 1000000);
      await emp.connect(a).buySkinUSDT(1);
      expect(await u.balanceOf(admin.address)).to.equal(500000);
      await expect(emp.connect(a).buySkinUSDT(1)).to.be.revertedWith("owned");
    });

    it("only admin sets prices", async () => {
      await expect(emp.connect(a).setSkinKub(1, 1)).to.be.revertedWith("admin");
    });
  });

  it("Crown only minted/burned by game, setGame once", async () => {
    await expect(crown.connect(a).mint(a.address, 1)).to.be.reverted;
    await expect(crown.setGame(a.address)).to.be.reverted;
    expect(await crown.getOwner()).to.equal(admin.address);
  });
});
